import type { OptionValues, Output, Sample } from "../../core/contract";

const data = '{"user id":7,"items":[{"name":"a","price":1.5,"note":null},{"name":"b","price":2}],"class":true,"extra":[]}';
const has = (name: string, options: OptionValues, parts: string[], json = data): Sample => ({
  name,
  inputs: { json },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    const missing = parts.filter((part) => !output.value.includes(part));
    if (missing.length) throw new Error(`Missing ${missing.join(" | ")} in\n${output.value}`);
  },
});

const samples: Sample[] = [
  {
    name: "typescript",
    inputs: { json: '{"id":1,"tags":["a",2],"owner":{"name":"x"}}' },
    expect:
      "export interface Owner {\n  name: string;\n}\n\nexport interface Root {\n  id: number;\n  tags: (number | string)[];\n  owner: Owner;\n}",
  },
  has("zod", { language: "zod" }, ["note: z.null().optional()", '["user id"]: z.number().int()', "export type Root = z.infer<typeof RootSchema>;"]),
  has("go", { language: "go" }, ["type Item struct", '`json:"user id"`', "UserID", '`json:"note,omitempty"`']),
  has("python", { language: "python" }, ["class Item(TypedDict):", "note: NotRequired[None]", 'Root = TypedDict(\n    "Root"']),
  has("rust", { language: "rust" }, ['#[serde(rename = "user id")]\n    pub user_id: i64', "pub class: bool", "pub extra: Vec<serde_json::Value>"]),
  has("csharp", { language: "csharp" }, ['[JsonPropertyName("price")]\n    public required double Price', "public required List<Item> Items"]),
  has("java", { language: "java" }, ["public record Root(", '@JsonProperty("class") boolean classValue', "List<Item> items"]),
  has("kotlin", { language: "kotlin" }, ['@SerialName("class") val `class`: Boolean', "data class Item("]),
  has("top level list", {}, ["export type Root = RootItem[];", "export interface RootItem"], '[{"a":1},{"a":null}]'),
  has("top level number", { language: "go", root: "my value" }, ["type MyValue int"], "3"),
  { name: "bad JSON", inputs: { json: "{a:1}" }, error: "invalid_input" },
  has("go key that is a dash", { language: "go" }, ['`json:"-,"`'], '{"-":1}'),
  ...(
    [
      ["typescript", "(number | null)[]"],
      ["zod", "z.array(z.number().int().nullable())"],
      ["go", "[]*int"],
      ["python", "list[int | None]"],
      ["rust", "Vec<Option<i64>>"],
      ["csharp", "List<int?>"],
      ["java", "List<Integer>"],
      ["kotlin", "List<Int?>"],
    ] as const
  ).map(([language, type]) => has(`null in a list, ${language}`, { language }, [type], '{"a":[1,null]}')),
];
export default samples;
