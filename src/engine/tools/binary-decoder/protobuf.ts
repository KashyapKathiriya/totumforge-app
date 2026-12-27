import { ToolError } from "../../core/contract";
import { exact, hex } from "./msgpack";

const MAX_DEPTH = 64;
const MAX_FIELDS = 500_000;

interface Wire {
  field: number;
  type: number;
  varint?: bigint;
  data?: Uint8Array;
}

function readVarint(bytes: Uint8Array, at: number): [bigint, number] | null {
  let value = BigInt(0);
  for (let i = 0; i < 10 && at + i < bytes.length; i++) {
    value |= BigInt(bytes[at + i] & 127) << BigInt(7 * i);
    if (bytes[at + i] < 128) return [BigInt.asUintN(64, value), at + i + 1];
  }
  return null;
}

/** Splits bytes into fields. Returns null when they are not a whole message. */
export function readFields(bytes: Uint8Array): Wire[] | null {
  const out: Wire[] = [];
  const open: number[] = [];
  let at = 0;
  while (at < bytes.length) {
    const tag = readVarint(bytes, at);
    if (!tag) return null;
    at = tag[1];
    const field = Number(tag[0] >> BigInt(3));
    const type = Number(tag[0] & BigInt(7));
    if (field < 1 || field > 536_870_911 || out.length > MAX_FIELDS) return null;
    if (type === 0) {
      const v = readVarint(bytes, at);
      if (!v) return null;
      out.push({ field, type, varint: v[0] });
      at = v[1];
    } else if (type === 1 || type === 5) {
      const size = type === 1 ? 8 : 4;
      if (at + size > bytes.length) return null;
      out.push({ field, type, data: bytes.subarray(at, (at += size)) });
    } else if (type === 2) {
      const length = readVarint(bytes, at);
      if (!length || length[0] > BigInt(bytes.length - length[1])) return null;
      at = length[1] + Number(length[0]);
      out.push({ field, type, data: bytes.subarray(length[1], at) });
    } else if (type === 3) {
      open.push(field);
      out.push({ field, type });
    } else if (type === 4) {
      if (open.pop() !== field) return null;
      out.push({ field, type });
    } else return null;
  }
  return open.length ? null : out;
}

const little = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset, data.byteLength);
const utf8 = (data: Uint8Array) => {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    return /[\x00-\x08\x0e-\x1f]/.test(text) ? null : text;
  } catch {
    return null;
  }
};

/** Without a schema only numbers and wire types are known, so length-delimited values are guessed. */
export function decodeRaw(bytes: Uint8Array): Record<string, unknown> {
  const fields = readFields(bytes);
  if (!fields)
    throw new ToolError("invalid_input", "This is not a whole Protobuf message.", {
      fix: "Check that the data is complete and has no length prefix or gRPC header, or choose MessagePack.",
    });
  let at = 0;
  const group = (depth: number): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    const seen: Record<string, unknown[]> = {};
    while (at < fields.length) {
      const { field, type, varint, data } = fields[at++];
      if (type === 4) break;
      let value: unknown;
      if (type === 0) value = exact(varint!);
      else if (type === 1) value = { fixed64: exact(little(data!).getBigUint64(0, true)), double: little(data!).getFloat64(0, true) };
      else if (type === 5) value = { fixed32: little(data!).getUint32(0, true), float: little(data!).getFloat32(0, true) };
      else if (type === 3) value = group(depth + 1);
      else value = guess(data!, depth);
      (seen[field] ??= []).push(value);
    }
    for (const [field, values] of Object.entries(seen)) out[field] = values.length === 1 ? values[0] : values;
    return out;
  };
  const guess = (data: Uint8Array, depth: number): unknown => {
    if (!data.length) return "";
    const text = utf8(data);
    if (depth < MAX_DEPTH && readFields(data)) {
      // Short words can also read as a message. Plain printable text is taken as text.
      if (text === null || !/^[\p{L}\p{N}\p{P}\p{S} \r\n\t]+$/u.test(text)) return decodeRaw(data);
    }
    return text ?? { $bytes: hex(data) };
  };
  return group(0);
}

/* ---------- Schema ---------- */

interface Field {
  name: string;
  type: string;
  repeated: boolean;
  map?: [string, string];
}
export interface Schema {
  messages: Map<string, Map<number, Field>>;
  enums: Map<string, Map<number, string>>;
  order: string[];
}

const SCALARS = new Set("double float int32 int64 uint32 uint64 sint32 sint64 fixed32 fixed64 sfixed32 sfixed64 bool string bytes".split(" "));

/** Reads the messages and enums of a .proto file. Services, imports and options are passed over. */
export function parseProto(source: string): Schema {
  // Quoted text is matched first, so that the // of an address is not taken for a comment.
  const plain = source.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, quoted?: string) => quoted ?? " ");
  const tokens = plain.match(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[\w.]+|-|\S/g) ?? [];
  const schema: Schema = { messages: new Map(), enums: new Map(), order: [] };
  let at = 0;
  const fail = (what: string) =>
    new ToolError("invalid_input", `The schema could not be read: ${what}.`, { fix: "Paste a complete .proto file, or leave the schema empty." });
  const next = () => {
    if (at >= tokens.length) throw fail("it ends early");
    return tokens[at++];
  };
  const expect = (token: string) => {
    const found = next();
    if (found !== token) throw fail(`"${found}" stands where "${token}" should be`);
  };
  /** Passes over one statement, with any braces inside it. */
  const skip = () => {
    let depth = 0;
    for (;;) {
      const token = next();
      if (token === "{") depth++;
      else if (token === "}" && --depth <= 0) return;
      else if (token === ";" && !depth) return;
    }
  };
  const number = () => {
    const sign = tokens[at] === "-" ? (at++, -1) : 1;
    const n = Number(next());
    if (!Number.isInteger(n)) throw fail("a field number is not a number");
    return sign * n;
  };
  const enumeration = (scope: string) => {
    const name = scope + next();
    const values = new Map<number, string>();
    schema.enums.set(name, values);
    expect("{");
    while (tokens[at] !== "}") {
      if (tokens[at] === "option" || tokens[at] === "reserved") skip();
      else if (tokens[at] === ";") at++;
      else {
        const value = next();
        expect("=");
        values.set(number(), value);
        while (next() !== ";");
      }
    }
    at++;
  };
  const message = (scope: string, depth: number) => {
    if (depth > MAX_DEPTH) throw fail("messages are nested too deeply");
    const name = scope + next();
    const fields = new Map<number, Field>();
    schema.messages.set(name, fields);
    schema.order.push(name);
    expect("{");
    body(name, fields, depth);
  };
  const body = (name: string, fields: Map<number, Field>, depth: number) => {
    for (;;) {
      const token = next();
      if (token === "}") return;
      if (token === ";") continue;
      if (token === "message") message(`${name}.`, depth + 1);
      else if (token === "enum") enumeration(`${name}.`);
      else if (["option", "reserved", "extensions", "extend"].includes(token)) {
        at--;
        skip();
      } else if (token === "oneof") {
        next();
        expect("{");
        body(name, fields, depth + 1);
      } else {
        const repeated = token === "repeated";
        let type = ["repeated", "optional", "required"].includes(token) ? next() : token;
        let map: [string, string] | undefined;
        if (type === "map") {
          expect("<");
          const key = next();
          expect(",");
          map = [key, next()];
          expect(">");
        } else if (type === "group") throw fail("groups are not supported");
        const field = next();
        expect("=");
        const id = number();
        while (next() !== ";");
        type = type.replace(/^\./, "");
        fields.set(id, { name: field, type, repeated, map });
      }
    }
  };
  let pack = "";
  while (at < tokens.length) {
    const token = next();
    if (token === "message") message("", 0);
    else if (token === "enum") enumeration("");
    else if (token === "package") {
      pack = `${next()}.`;
      expect(";");
    } else if (token !== ";") {
      at--;
      skip();
    }
  }
  if (!schema.order.length) throw fail("it has no message");
  if (pack) {
    // Types may be written with the package in front.
    for (const [name, value] of [...schema.messages]) schema.messages.set(pack + name, value);
    for (const [name, value] of [...schema.enums]) schema.enums.set(pack + name, value);
  }
  return schema;
}

/** A type name is looked up in the message that uses it, then in each one around it. */
function resolve(schema: Schema, scope: string, type: string): string | null {
  const parts = scope.split(".");
  for (let i = parts.length; i >= 0; i--) {
    const name = [...parts.slice(0, i), type].join(".");
    if (schema.messages.has(name) || schema.enums.has(name)) return name;
  }
  return null;
}

export function decodeWith(schema: Schema, name: string, bytes: Uint8Array, depth = 0): Record<string, unknown> {
  const mismatch = (what: string) =>
    new ToolError("invalid_input", `The data does not fit ${name}: ${what}.`, { fix: "Check the message name and the schema, or empty the schema." });
  if (depth > MAX_DEPTH) throw mismatch("it is nested too deeply");
  const wire = readFields(bytes);
  if (!wire) throw mismatch("it is not a whole message");
  const fields = schema.messages.get(name)!;
  const out = new Map<string, unknown>();

  const wireType = (type: string) =>
    ["double", "fixed64", "sfixed64"].includes(type)
      ? 1
      : ["float", "fixed32", "sfixed32"].includes(type)
        ? 5
        : ["string", "bytes"].includes(type)
          ? 2
          : 0;
  const number = (type: string, v: bigint) => {
    if (type === "bool") return v !== BigInt(0);
    if (type === "sint32" || type === "sint64") return exact((v >> BigInt(1)) ^ -(v & BigInt(1)));
    if (type === "int32") return Number(BigInt.asIntN(32, v));
    if (type === "int64") return exact(BigInt.asIntN(64, v));
    if (type === "uint32") return Number(BigInt.asUintN(32, v));
    return exact(v);
  };
  const fixed = (type: string, data: Uint8Array) => {
    const view = little(data);
    if (type === "double") return view.getFloat64(0, true);
    if (type === "float") return view.getFloat32(0, true);
    if (type === "fixed32") return view.getUint32(0, true);
    if (type === "sfixed32") return view.getInt32(0, true);
    return exact(type === "fixed64" ? view.getBigUint64(0, true) : view.getBigInt64(0, true));
  };
  /** The values in one field, which is more than one when numbers are packed. */
  const values = (scope: string, type: string, item: Wire, packable = false): unknown[] => {
    if (SCALARS.has(type)) {
      const wanted = wireType(type);
      if (item.type === wanted) {
        if (type === "string") return [new TextDecoder().decode(item.data)];
        if (type === "bytes") return [{ $bytes: hex(item.data!) }];
        return [wanted === 0 ? number(type, item.varint!) : fixed(type, item.data!)];
      }
      if (!packable || item.type !== 2 || wanted === 2) throw mismatch(`field ${item.field} is not a ${type}`);
      const data = item.data!;
      const list: unknown[] = [];
      for (let at = 0; at < data.length;) {
        if (wanted === 0) {
          const v = readVarint(data, at);
          if (!v) throw mismatch(`field ${item.field} has a broken packed list`);
          list.push(number(type, v[0]));
          at = v[1];
        } else {
          const size = wanted === 1 ? 8 : 4;
          if (at + size > data.length) throw mismatch(`field ${item.field} has a broken packed list`);
          list.push(fixed(type, data.subarray(at, (at += size))));
        }
      }
      return list;
    }
    const full = resolve(schema, scope, type);
    if (!full) throw mismatch(`the type ${type} is not in the schema`);
    const names = schema.enums.get(full);
    if (names) return values(scope, "int32", item, packable).map((n) => names.get(n as number) ?? n);
    if (item.type !== 2) throw mismatch(`field ${item.field} is not a message`);
    return [decodeWith(schema, full, item.data!, depth + 1)];
  };

  for (const item of wire) {
    if (item.type === 3 || item.type === 4) throw mismatch("it uses groups");
    const field = fields.get(item.field);
    if (!field) {
      // Kept, so that nothing is lost when the schema is older than the data.
      out.set(`unknown ${item.field}`, item.type === 0 ? exact(item.varint!) : hex(item.data!));
    } else if (field.map) {
      if (item.type !== 2) throw mismatch(`field ${item.field} is not a map`);
      const entry = readFields(item.data!);
      if (!entry) throw mismatch(`field ${item.field} is a broken map entry`);
      const read = (id: number, type: string) => {
        const found = entry.find((e) => e.field === id);
        if (found) return values(name, type, found)[0];
        if (type === "string") return "";
        if (type === "bool") return false;
        return SCALARS.has(type) ? 0 : {};
      };
      const map = (out.get(field.name) ?? {}) as Record<string, unknown>;
      Object.defineProperty(map, String(read(1, field.map[0])), {
        value: read(2, field.map[1]),
        enumerable: true,
        configurable: true,
        writable: true,
      });
      out.set(field.name, map);
    } else if (field.repeated) {
      const list = (out.get(field.name) ?? []) as unknown[];
      for (const value of values(name, field.type, item, true)) list.push(value);
      out.set(field.name, list);
    } else out.set(field.name, values(name, field.type, item).at(-1));
  }
  return Object.fromEntries(out);
}
