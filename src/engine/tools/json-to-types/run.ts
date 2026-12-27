import { ToolError, type RunTool } from "../../core/contract";
import { losesPrecision, parseJson } from "../../core/json";
import { shapeOf, type Shape } from "../../core/json-shape";
import { count, textOutput } from "../../core/text";

const LONGEST = 1_000_000;
const MOST_TYPES = 1_000;

type Ref =
  | { kind: "any" | "null" | "bool" | "int" | "long" | "float" | "text" }
  | { kind: "list"; item: Ref; nil: boolean }
  | { kind: "object"; name: string }
  | { kind: "union"; of: Ref[] };

interface Field {
  key: string;
  type: Ref;
  nil: boolean;
  optional: boolean;
}
interface Model {
  name: string;
  fields: Field[];
}

const words = (text: string) =>
  text
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
function pascal(text: string, fallback = "Type") {
  const name = words(text).map(capital).join("") || fallback;
  return /^\p{N}/u.test(name) ? `${fallback}${name}` : name;
}
const camel = (text: string) => {
  const [first = "field", ...rest] = words(text);
  const name = first.toLowerCase() + rest.map(capital).join("");
  return /^\p{N}/u.test(name) ? `n${name}` : name;
};
const snake = (text: string) => {
  const name =
    words(text)
      .map((w) => w.toLowerCase())
      .join("_") || "field";
  return /^\p{N}/u.test(name) ? `n${name}` : name;
};
const singular = (name: string) =>
  /ies$/.test(name)
    ? `${name.slice(0, -3)}y`
    : /(ss|us|is)$/.test(name)
      ? `${name}Item`
      : /(ches|shes|xes|sses)$/.test(name)
        ? name.slice(0, -2)
        : /s$/.test(name)
          ? name.slice(0, -1)
          : `${name}Item`;

/** Names that the languages already use. */
const TAKEN = new Set(
  "Any Array Boolean Bool Box Class Data Date Dictionary Double Error Float Function Int Integer List Literal Long Map Math Number Object Option Optional Record Required Result Self Serializable Set String Symbol Task Tuple Type TypedDict Unit Value Vec JsonElement JsonPropertyName JsonProperty SerialName Serialize Deserialize NotRequired None True False".split(
    " ",
  ),
);

function build(root: Shape, rootName: string) {
  const models: Model[] = [];
  const used = new Set(TAKEN);
  const unique = (base: string) => {
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base}${i}`;
    used.add(name);
    return name;
  };
  const refOf = (shape: Shape, name: string): Ref => {
    const of: Ref[] = [];
    if (shape.bool) of.push({ kind: "bool" });
    if (shape.float) of.push({ kind: "float" });
    else if (shape.int) of.push({ kind: shape.big ? "long" : "int" });
    if (shape.text) of.push({ kind: "text" });
    if (shape.object) {
      const own = unique(TAKEN.has(name) ? `${name}Type` : name);
      const model: Model = { name: own, fields: [] };
      for (const [key, field] of shape.object.fields)
        model.fields.push({
          key,
          type: refOf(field.shape, pascal(key)),
          nil: !!field.shape.nil,
          optional: field.seen < shape.object.seen,
        });
      // Children go first, so that every name is defined before it is used.
      models.push(model);
      if (models.length > MOST_TYPES)
        throw new ToolError("too_large", `The JSON needs more than ${MOST_TYPES.toLocaleString("en")} types.`, {
          fix: "Paste a smaller example. Keys that are really ids make one type each.",
        });
      of.push({ kind: "object", name: own });
    }
    if (shape.list) {
      const item = refOf(shape.list, singular(name));
      of.push({ kind: "list", item, nil: !!shape.list.nil && item.kind !== "null" });
    }
    if (of.length > 1) return { kind: "union", of };
    return of[0] ?? { kind: shape.nil ? "null" : "any" };
  };
  // A lone object takes the name itself. Anything else keeps it for the alias.
  if (!root.object || root.list || root.bool || root.int || root.float || root.text) used.add(rootName);
  const top = refOf(root, rootName);
  const alias = top.kind === "object" ? null : top;
  return { models, alias, rootNil: !!root.nil && top.kind !== "null", name: rootName };
}

type Built = ReturnType<typeof build>;
const identifier = /^[A-Za-z_$][\w$]*$/;
const quote = (text: string) => JSON.stringify(text);
const block = (parts: (string | false | null | undefined)[]) => `${parts.filter(Boolean).join("\n\n")}\n`;

/** Makes field names that differ from each other. */
function namer(used = new Set<string>()) {
  return (base: string) => {
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base}${i}`;
    used.add(name);
    return name;
  };
}

function typescript({ models, alias, rootNil, name }: Built) {
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "any":
        return "unknown";
      case "null":
        return "null";
      case "bool":
        return "boolean";
      case "int":
      case "long":
      case "float":
        return "number";
      case "text":
        return "string";
      case "object":
        return ref.name;
      case "list":
        return ref.nil ? `(${type(ref.item)} | null)[]` : ref.item.kind === "union" ? `(${type(ref.item)})[]` : `${type(ref.item)}[]`;
      case "union":
        return ref.of.map(type).join(" | ");
    }
  };
  return block([
    ...models.map((model) => {
      const lines = model.fields.map((f) => {
        const value = f.nil && f.type.kind !== "null" ? `${type(f.type)} | null` : type(f.type);
        return `  ${identifier.test(f.key) ? f.key : quote(f.key)}${f.optional ? "?" : ""}: ${value};`;
      });
      return `export interface ${model.name} {\n${lines.join("\n")}${lines.length ? "\n" : ""}}`;
    }),
    alias && `export type ${name} = ${type(alias)}${rootNil ? " | null" : ""};`,
  ]);
}

function zod({ models, alias, rootNil, name }: Built) {
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "any":
        return "z.unknown()";
      case "null":
        return "z.null()";
      case "bool":
        return "z.boolean()";
      case "int":
      case "long":
        return "z.number().int()";
      case "float":
        return "z.number()";
      case "text":
        return "z.string()";
      case "object":
        return `${ref.name}Schema`;
      case "list":
        return `z.array(${type(ref.item)}${ref.nil ? ".nullable()" : ""})`;
      case "union":
        return `z.union([${ref.of.map(type).join(", ")}])`;
    }
  };
  const last = alias ? name : models.at(-1)!.name;
  return block([
    'import { z } from "zod";',
    ...models.map((model) => {
      const lines = model.fields.map((f) => {
        const value = type(f.type) + (f.nil && f.type.kind !== "null" ? ".nullable()" : "") + (f.optional ? ".optional()" : "");
        return `  ${identifier.test(f.key) && f.key !== "__proto__" ? f.key : `[${quote(f.key)}]`}: ${value},`;
      });
      return `export const ${model.name}Schema = z.object({\n${lines.join("\n")}${lines.length ? "\n" : ""}});`;
    }),
    alias && `export const ${name}Schema = ${type(alias)}${rootNil ? ".nullable()" : ""};`,
    `export type ${last} = z.infer<typeof ${last}Schema>;`,
  ]);
}

const INITIALISMS = new Set("API CPU CSS DNS HTML HTTP HTTPS ID IP JSON SKU SQL TCP TLS UDP UI URI URL UUID XML".split(" "));

function go({ models, alias, name }: Built) {
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "bool":
        return "bool";
      case "int":
        return "int";
      case "long":
        return "int64";
      case "float":
        return "float64";
      case "text":
        return "string";
      case "object":
        return ref.name;
      case "list":
        // A null in a list of plain values would be read as zero.
        return `[]${ref.nil && !/^(any$|\[\])/.test(type(ref.item)) ? "*" : ""}${type(ref.item)}`;
      default:
        return "any";
    }
  };
  return block([
    ...models.map((model) => {
      const unique = namer();
      const rows = model.fields.map((f) => {
        const field = unique(
          words(f.key)
            .map((w) => (INITIALISMS.has(w.toUpperCase()) ? w.toUpperCase() : capital(w)))
            .join("")
            .replace(/^(?=[^\p{Lu}])/u, "Field") || "Field",
        );
        const plain = type(f.type);
        const pointer = (f.nil || f.optional) && plain !== "any" && !plain.startsWith("[]");
        // encoding/json cannot read these characters from a tag, and a lone "-" leaves the field out.
        const tag = /^[^"'`,\\]+$/.test(f.key)
          ? `\`json:"${f.key}${f.optional ? ",omitempty" : f.key === "-" ? "," : ""}"\``
          : `// key ${quote(f.key)} cannot be a tag`;
        return [field, pointer ? `*${plain}` : plain, tag];
      });
      const widest = [0, 1].map((i) => Math.max(0, ...rows.map((r) => r[i].length)));
      const lines = rows.map(([a, b, c]) => `\t${a.padEnd(widest[0])} ${b.padEnd(widest[1])} ${c}`);
      return `type ${model.name} struct {\n${lines.join("\n")}${lines.length ? "\n" : ""}}`;
    }),
    alias && `type ${name} ${type(alias)}`,
  ]);
}

const PYTHON_WORDS = new Set(
  "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(
    " ",
  ),
);

function python({ models, alias, rootNil, name }: Built) {
  const typing = new Set<string>();
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "any":
        typing.add("Any");
        return "Any";
      case "null":
        return "None";
      case "bool":
        return "bool";
      case "int":
      case "long":
        return "int";
      case "float":
        return "float";
      case "text":
        return "str";
      case "object":
        return ref.name;
      case "list":
        return `list[${type(ref.item)}${ref.nil ? " | None" : ""}]`;
      case "union":
        return ref.of.map(type).join(" | ");
    }
  };
  const classes = models.map((model) => {
    typing.add("TypedDict");
    const fields = model.fields.map((f) => {
      let value = type(f.type) + (f.nil && f.type.kind !== "null" ? " | None" : "");
      if (f.optional) {
        typing.add("NotRequired");
        value = `NotRequired[${value}]`;
      }
      return [f.key, value] as const;
    });
    if (fields.every(([key]) => /^[A-Za-z_]\w*$/.test(key) && !PYTHON_WORDS.has(key) && !key.startsWith("__")))
      return `class ${model.name}(TypedDict):\n${fields.map(([key, value]) => `    ${key}: ${value}`).join("\n") || "    pass"}`;
    // Keys that are not Python names need the other way of writing it.
    return `${model.name} = TypedDict(\n    ${quote(model.name)},\n    {\n${fields.map(([key, value]) => `        ${quote(key)}: ${value},`).join("\n")}\n    },\n)`;
  });
  const top = alias && `${name} = ${type(alias)}${rootNil ? " | None" : ""}`;
  const imports = typing.size ? `from typing import ${[...typing].sort().join(", ")}` : "";
  return `${[imports, ...classes, top].filter(Boolean).join("\n\n\n")}\n`;
}

const RUST_WORDS = new Set(
  "as async await break const continue dyn else enum extern false fn for gen if impl in let loop match mod move mut pub ref return static struct trait true type unsafe use where while abstract become box do final macro override priv try typeof unsized virtual yield".split(
    " ",
  ),
);

function rust({ models, alias, rootNil, name }: Built) {
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "bool":
        return "bool";
      case "int":
      case "long":
        return "i64";
      case "float":
        return "f64";
      case "text":
        return "String";
      case "object":
        return ref.name;
      case "list":
        return ref.nil ? `Vec<Option<${type(ref.item)}>>` : `Vec<${type(ref.item)}>`;
      default:
        return "serde_json::Value";
    }
  };
  const structs = models.map((model) => {
    const unique = namer();
    const lines = model.fields.map((f) => {
      let field = snake(f.key);
      if (["self", "super", "crate"].includes(field)) field += "_field";
      field = unique(field);
      const rename = field !== f.key;
      if (RUST_WORDS.has(field)) field = `r#${field}`;
      const option = f.optional || (f.nil && f.type.kind !== "null");
      const attributes = [rename && `rename = ${quote(f.key)}`, f.optional && 'default, skip_serializing_if = "Option::is_none"'].filter(Boolean);
      const value = option ? `Option<${type(f.type)}>` : type(f.type);
      return `${attributes.length ? `    #[serde(${attributes.join(", ")})]\n` : ""}    pub ${field}: ${value},`;
    });
    return `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${model.name} {\n${lines.join("\n")}${lines.length ? "\n" : ""}}`;
  });
  const top = alias && `pub type ${name} = ${rootNil ? `Option<${type(alias)}>` : type(alias)};`;
  return block([models.length > 0 && "use serde::{Deserialize, Serialize};", ...structs, top]);
}

function csharp({ models, alias, name }: Built) {
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "bool":
        return "bool";
      case "int":
        return "int";
      case "long":
        return "long";
      case "float":
        return "double";
      case "text":
        return "string";
      case "object":
        return ref.name;
      case "list":
        return `List<${type(ref.item)}${ref.nil ? "?" : ""}>`;
      default:
        return "JsonElement";
    }
  };
  const classes = models.map((model) => {
    const unique = namer(new Set([model.name]));
    const lines = model.fields.map((f) => {
      const optional = f.optional || f.nil || f.type.kind === "null";
      return `    [JsonPropertyName(${quote(f.key)})]\n    public ${optional ? "" : "required "}${type(f.type)}${optional ? "?" : ""} ${unique(pascal(f.key, "Field"))} { get; set; }`;
    });
    return `public sealed class ${model.name}\n{\n${lines.join("\n\n")}${lines.length ? "\n" : ""}}`;
  });
  const top = alias && `// The JSON is not an object. Read it as ${type(alias)}${alias.kind === "list" ? "" : ` (${name})`}.`;
  return block(["using System.Collections.Generic;\nusing System.Text.Json;\nusing System.Text.Json.Serialization;", top, ...classes]);
}

const JAVA_WORDS = new Set(
  "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null _ clone finalize getClass hashCode notify notifyAll toString wait".split(
    " ",
  ),
);

function java({ models, alias, name }: Built) {
  const type = (ref: Ref, boxed: boolean): string => {
    switch (ref.kind) {
      case "bool":
        return boxed ? "Boolean" : "boolean";
      case "int":
        return boxed ? "Integer" : "int";
      case "long":
        return boxed ? "Long" : "long";
      case "float":
        return boxed ? "Double" : "double";
      case "text":
        return "String";
      case "object":
        return ref.name;
      case "list":
        return `List<${type(ref.item, true)}>`;
      default:
        return "Object";
    }
  };
  // The outermost type comes first and is the public one.
  const records = [...models].reverse().map((model, i) => {
    const unique = namer();
    const lines = model.fields.map((f) => {
      let field = camel(f.key);
      if (JAVA_WORDS.has(field)) field += "Value";
      return `    @JsonProperty(${quote(f.key)}) ${type(f.type, f.optional || f.nil)} ${unique(field)}`;
    });
    return `${i === 0 && !alias ? "public " : ""}record ${model.name}(${lines.length ? `\n${lines.join(",\n")}\n` : ""}) {}`;
  });
  const imports = "import com.fasterxml.jackson.annotation.JsonProperty;\nimport java.util.List;";
  const top = alias && `// The JSON is not an object. Read it as ${type(alias, true)} (${name}).`;
  return block([imports, top, ...records]);
}

const KOTLIN_WORDS = new Set(
  "as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while".split(
    " ",
  ),
);

function kotlin({ models, alias, rootNil, name }: Built) {
  let element = false;
  const type = (ref: Ref): string => {
    switch (ref.kind) {
      case "bool":
        return "Boolean";
      case "int":
        return "Int";
      case "long":
        return "Long";
      case "float":
        return "Double";
      case "text":
        return "String";
      case "object":
        return ref.name;
      case "list":
        return `List<${type(ref.item)}${ref.nil ? "?" : ""}>`;
      default:
        element = true;
        return "JsonElement";
    }
  };
  const classes = models.map((model) => {
    const unique = namer();
    const lines = model.fields.map((f) => {
      let field = unique(camel(f.key));
      if (KOTLIN_WORDS.has(field)) field = `\`${field}\``;
      const nil = f.nil || f.optional || f.type.kind === "null";
      const text = quote(f.key).replace(/\$/g, "\\$");
      return `    @SerialName(${text}) val ${field}: ${type(f.type)}${nil ? "?" : ""}${f.optional ? " = null" : ""},`;
    });
    // A data class needs at least one property.
    return `@Serializable\n${lines.length ? `data class ${model.name}(\n${lines.join("\n")}\n)` : `class ${model.name}`}`;
  });
  const top = alias && `typealias ${name} = ${type(alias)}${rootNil ? "?" : ""}`;
  const imports = [
    models.length > 0 && "import kotlinx.serialization.SerialName\nimport kotlinx.serialization.Serializable",
    element && "import kotlinx.serialization.json.JsonElement",
  ]
    .filter(Boolean)
    .join("\n");
  return block([imports, ...classes, top]);
}

const WRITERS: Record<string, (built: Built) => string> = { typescript, zod, go, python, rust, csharp, java, kotlin };

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.json ?? "");
  if (source.length > LONGEST)
    throw new ToolError("too_large", "The JSON is longer than 1 million characters.", { fix: "Paste a smaller example with the same shape." });
  const data = parseJson(source);
  const built = build(shapeOf(data), pascal(String(options.root), "Root"));
  const output = WRITERS[String(options.language)](built);
  const facts = [count(built.models.length, "type")];
  if (losesPrecision(source)) facts.push("A number is too long for JavaScript");
  return textOutput(output.trimEnd(), facts);
};
