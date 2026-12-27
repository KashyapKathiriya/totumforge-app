import { ToolError } from "../../core/contract";

export type Node = Record<string, unknown>;
const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const object = (value: unknown): Node => (value && typeof value === "object" && !Array.isArray(value) ? (value as Node) : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown) => (typeof value === "string" ? value : value === undefined || value === null ? "" : String(value));

const unescapePart = (part: string) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

export function describeSpec(root: Node) {
  /** Samples of large specs can grow without end, so the work is counted. */
  let budget = 100_000;
  const spend = () => {
    if (--budget < 0) throw new ToolError("too_large", "This spec expands into too much to show.", { fix: "Open a smaller part of it." });
  };

  /** Follows "#/..." references inside the file. Others are never fetched. */
  const follow = (value: unknown, seen: Set<string> = new Set()): { node: Node; ref?: string; loop?: boolean } => {
    const node = object(value);
    const ref = node.$ref;
    if (typeof ref !== "string") return { node };
    if (seen.has(ref)) return { node: {}, ref, loop: true };
    if (!ref.startsWith("#/")) return { node: {}, ref };
    let found: unknown = root;
    for (const part of ref.slice(2).split("/")) found = object(found)[unescapePart(part).replace(/~1/g, "/").replace(/~0/g, "~")];
    seen.add(ref);
    return { ...follow(found, seen), ref };
  };

  /** A payload that fits the schema: its examples where given, else a placeholder of the right type. */
  const sample = (value: unknown, path: Set<string>, depth: number, writing: boolean): unknown => {
    spend();
    const ref = text(object(value).$ref);
    if (ref && path.has(ref)) return `(${ref.split("/").pop()} again)`;
    const { node: schema } = follow(value);
    if (ref && !ref.startsWith("#/")) return `(${ref} is in another file)`;
    const inner = ref ? new Set([...path, ref]) : path;
    if (schema.example !== undefined) return schema.example;
    if (list(schema.examples).length) return list(schema.examples)[0];
    if (schema.default !== undefined) return schema.default;
    if (schema.const !== undefined) return schema.const;
    if (list(schema.enum).length) return list(schema.enum)[0];
    if (depth > 8) return "…";
    const next = (child: unknown) => sample(child, inner, depth + 1, writing);
    if (list(schema.allOf).length) {
      const parts = list(schema.allOf).map(next);
      if (schema.properties) parts.push(next({ type: "object", properties: schema.properties }));
      return parts.every((p) => p && typeof p === "object" && !Array.isArray(p)) ? Object.assign({}, ...parts) : parts[0];
    }
    const choice = list(schema.oneOf)[0] ?? list(schema.anyOf)[0];
    if (choice !== undefined) return next(choice);
    const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== "null") : schema.type;
    if (type === "object" || schema.properties || schema.additionalProperties) {
      const entries = Object.entries(object(schema.properties))
        // Fields the server sets are not sent, and secrets that are sent are not returned.
        .filter(([, child]) => !follow(child).node[writing ? "readOnly" : "writeOnly"])
        .map(([key, child]) => [key, next(child)]);
      if (!entries.length && typeof schema.additionalProperties === "object") entries.push(["key", next(schema.additionalProperties)]);
      return Object.fromEntries(entries);
    }
    if (type === "array" || schema.items) return [next(schema.items)];
    if (type === "integer" || type === "number") return schema.minimum ?? 0;
    if (type === "boolean") return true;
    if (type === "null") return null;
    if (type !== "string") return {};
    const formats: Record<string, string> = {
      "date-time": "2026-01-15T09:30:00Z",
      date: "2026-01-15",
      email: "user@example.com",
      uuid: "3f2b8c1e-9d4a-4b7e-a1c5-6f0e2d9b8a47",
      uri: "https://example.com",
      url: "https://example.com",
      ipv4: "192.0.2.1",
      byte: "aGVsbG8=",
    };
    return formats[text(schema.format)] ?? "string";
  };
  const typeName = (value: unknown): string => {
    const ref = text(object(value).$ref);
    if (ref) return ref.split("/").pop()!;
    const schema = object(value);
    if (schema.type === "array" || schema.items) return `${schema.items ? typeName(schema.items) : "any"}[]`;
    return text(schema.type) + (schema.format ? ` (${text(schema.format)})` : "");
  };

  /** The sample for a body: from the content's own examples, or from its schema. */
  const body = (holder: Node, writing: boolean) => {
    const content = object(holder.content);
    const type = Object.keys(content).find((key) => key.includes("json")) ?? Object.keys(content)[0];
    const media = object(type ? content[type] : holder);
    const given = media.example ?? follow(Object.values(object(media.examples))[0]).node.value ?? object(holder.examples)["application/json"];
    const value = given ?? (media.schema ? sample(media.schema, new Set(), 0, writing) : undefined);
    if (value === undefined) return undefined;
    return {
      type: type ?? "application/json",
      schema: typeName(media.schema),
      sample: typeof value === "string" ? value : JSON.stringify(value, null, 2),
    };
  };

  const operations = Object.entries(object(root.paths)).flatMap(([path, item]) => {
    const pathItem = follow(item).node;
    return METHODS.filter((method) => pathItem[method]).map((method) => {
      spend();
      const operation = object(pathItem[method]);
      const parameters = new Map<string, Node>();
      // The operation's own parameters replace those of the path.
      for (const raw of [...list(pathItem.parameters), ...list(operation.parameters)]) {
        const p = follow(raw).node;
        parameters.set(`${text(p.in)} ${text(p.name)}`, p);
      }
      const all = [...parameters.values()];
      const swaggerBody = all.find((p) => p.in === "body");
      const form = all.filter((p) => p.in === "formData");
      let request = operation.requestBody ? body(follow(operation.requestBody).node, true) : undefined;
      if (swaggerBody) request = body({ schema: swaggerBody.schema }, true);
      else if (form.length) request = body({ schema: { type: "object", properties: Object.fromEntries(form.map((p) => [text(p.name), p])) } }, true);
      return {
        method: method.toUpperCase(),
        path,
        summary: text(operation.summary),
        description: text(operation.description).slice(0, 2000),
        tags: list(operation.tags).map(text),
        deprecated: operation.deprecated === true,
        parameters: all
          .filter((p) => p.in !== "body" && p.in !== "formData")
          .map((p) => ({
            name: text(p.name),
            in: text(p.in),
            required: p.required === true,
            type: typeName(p.schema ?? p),
            description: text(p.description).slice(0, 500),
          })),
        request,
        responses: Object.entries(object(operation.responses)).map(([status, raw]) => {
          const response = follow(raw).node;
          return { status, description: text(response.description).slice(0, 500), body: body(response, false) };
        }),
      };
    });
  });

  const info = object(root.info);
  const swaggerServer = root.host ? `${text(list(root.schemes)[0]) || "https"}://${text(root.host)}${text(root.basePath)}` : text(root.basePath);
  const schemas = Object.entries(object(root.components ? object(root.components).schemas : root.definitions)).map(([name, schema]) => ({
    name,
    sample: JSON.stringify(sample(schema, new Set(), 0, false), null, 2) ?? "",
  }));
  return {
    title: text(info.title) || "Untitled API",
    version: text(info.version),
    spec: root.swagger !== undefined ? `Swagger ${text(root.swagger)}` : `OpenAPI ${text(root.openapi)}`,
    description: text(info.description).slice(0, 4000),
    servers: root.servers ? list(root.servers).map((s) => text(object(s).url)) : swaggerServer ? [swaggerServer] : [],
    operations,
    schemas,
  };
}
export type Spec = ReturnType<typeof describeSpec>;
