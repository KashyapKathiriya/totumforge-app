import { Validator, type OutputUnit, type Schema, type SchemaDraft } from "@cfworker/json-schema";
import { ToolError, type RecordOutput, type RunTool } from "../../core/contract";
import { losesPrecision, parseJson, type Json } from "../../core/json";
import { shapeOf, type Shape } from "../../core/json-shape";
import { count, textOutput } from "../../core/text";

const LONGEST = 1_000_000;
const MOST_ROWS = 200;
/** Checking that items are unique compares every pair. */
const MOST_UNIQUE = 5_000;

const DIALECTS: Record<SchemaDraft, string> = {
  "4": "http://json-schema.org/draft-04/schema#",
  "7": "http://json-schema.org/draft-07/schema#",
  "2019-09": "https://json-schema.org/draft/2019-09/schema",
  "2020-12": "https://json-schema.org/draft/2020-12/schema",
};

function draftOf(schema: Json, chosen: string): SchemaDraft {
  if (chosen !== "auto") return chosen as SchemaDraft;
  const named = schema && typeof schema === "object" && !Array.isArray(schema) ? String(schema.$schema ?? "") : "";
  if (named.includes("draft-04")) return "4";
  if (/draft-0[67]/.test(named)) return "7";
  return named.includes("2019-09") ? "2019-09" : "2020-12";
}

function write(shape: Shape): Schema {
  const types: string[] = [];
  if (shape.nil) types.push("null");
  if (shape.bool) types.push("boolean");
  if (shape.float) types.push("number");
  else if (shape.int) types.push("integer");
  if (shape.text) types.push("string");
  if (shape.object) types.push("object");
  if (shape.list) types.push("array");
  const schema: Schema = {};
  if (types.length) schema.type = (types.length === 1 ? types[0] : types) as Schema["type"];
  if (shape.object) {
    const fields = [...shape.object.fields];
    schema.properties = Object.fromEntries(fields.map(([key, field]) => [key, write(field.shape)]));
    const required = fields.filter(([, field]) => field.seen === shape.object!.seen).map(([key]) => key);
    if (required.length) schema.required = required;
  }
  if (shape.list && Object.keys(shape.list).length) schema.items = write(shape.list);
  return schema;
}

/** Errors that only say that something further down failed. */
const WRAPPERS = new Set([
  "properties",
  "patternProperties",
  "additionalProperties",
  "items",
  "prefixItems",
  "additionalItems",
  "$ref",
  "$recursiveRef",
  "allOf",
  "if",
  "dependentSchemas",
  "dependencies",
]);

function tidy(errors: OutputUnit[]) {
  const forbidden = new Set(errors.filter((e) => e.keyword === "false").map((e) => e.instanceLocation));
  const found: { at: string; text: string }[] = [];
  const named = new Set<string>();
  for (const error of errors) {
    const extra = /^Property "(.*)" does not match additional properties schema\.$/.exec(error.error);
    if (error.keyword === "additionalProperties" && extra) {
      const at = `${error.instanceLocation}/${extra[1].replace(/~/g, "~0").replace(/\//g, "~1")}`;
      if (!forbidden.has(at)) continue;
      named.add(at);
      found.push({ at, text: `The property “${extra[1]}” is not allowed.` });
    } else if (error.keyword === "false") {
      if (!named.has(error.instanceLocation)) found.push({ at: error.instanceLocation, text: "No value is allowed here." });
    } else if (!WRAPPERS.has(error.keyword)) found.push({ at: error.instanceLocation, text: error.error });
  }
  // Nothing but wrappers: show them rather than nothing.
  return found.length ? found : errors.map((e) => ({ at: e.instanceLocation, text: e.error }));
}

function checkSize(value: Json) {
  const stack: Json[] = [value];
  while (stack.length) {
    const next = stack.pop()!;
    if (Array.isArray(next) && next.length > MOST_UNIQUE)
      throw new ToolError("too_large", `A list is too long to check for repeated items (over ${MOST_UNIQUE.toLocaleString("en")}).`, {
        fix: "Remove uniqueItems from the schema, or check a shorter list.",
      });
    if (next && typeof next === "object") for (const child of Object.values(next)) stack.push(child);
  }
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.json ?? "");
  const schemaSource = String(inputs.schema ?? "");
  if (source.length + schemaSource.length > LONGEST)
    throw new ToolError("too_large", "The input is longer than 1 million characters.", { fix: "Check a smaller document." });
  const data = parseJson(source);

  if (options.mode === "generate") {
    const draft = options.draft === "auto" ? "2020-12" : (options.draft as SchemaDraft);
    const schema = { $schema: DIALECTS[draft], ...write(shapeOf(data)) };
    return textOutput(JSON.stringify(schema, null, 2), [`Draft ${draft}`, "Check the types and required fields"], "json");
  }

  if (!schemaSource.trim()) throw new ToolError("invalid_input", "There is no schema.", { fix: "Paste a schema, or switch to Generate." });
  const schema = parseJson(schemaSource);
  if (typeof schema !== "boolean" && (!schema || typeof schema !== "object" || Array.isArray(schema)))
    throw new ToolError("invalid_input", "A schema is an object, true or false.", { fix: 'Start with something like {"type": "object"}.' });
  if (schemaSource.includes('"uniqueItems"')) checkSize(data);
  const draft = draftOf(schema, String(options.draft));

  let result;
  try {
    result = new Validator(schema as Schema | boolean, draft, false).validate(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new ToolError("invalid_input", "The schema cannot be used.", {
      fix:
        error instanceof RangeError
          ? "Look for a $ref that points back to itself."
          : "Keep every $ref inside this schema, and check each pattern. Schemas at other addresses are not downloaded.",
      details: message.slice(0, 500),
    });
  }

  const errors = result.valid ? [] : tidy(result.errors);
  const output: RecordOutput = {
    kind: "record",
    rows: result.valid
      ? [{ label: "Result", value: "The JSON matches the schema.", tone: "good" }]
      : errors.slice(0, MOST_ROWS).map((e) => ({ label: e.at.slice(1) || "(root)", value: e.text, tone: "bad" })),
    facts: [result.valid ? "Valid" : count(errors.length, "error"), `Draft ${draft}`],
  };
  if (errors.length > MOST_ROWS) output.facts.push(`First ${MOST_ROWS} shown`);
  if (losesPrecision(source) || losesPrecision(schemaSource)) output.facts.push("A number is too long to check exactly");
  return output;
};
