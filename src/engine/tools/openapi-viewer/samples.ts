import type { Output, Sample } from "../../core/contract";
import type { Spec } from "./describe";

const check = (test: (spec: Spec) => boolean) => (output: Output) => {
  if (output.kind !== "text" || !test(JSON.parse(output.value) as Spec)) throw new Error(output.kind === "text" ? output.value : "Expected text");
};
const yaml = `openapi: 3.0.3
info: { title: Shop, version: "1" }
paths:
  /tools/{id}:
    parameters:
      - { name: id, in: path, required: true, schema: { type: integer } }
    post:
      requestBody:
        content:
          application/json:
            schema: { $ref: "#/components/schemas/Tool" }
      responses:
        "200":
          description: OK
          content:
            application/json:
              schema: { type: array, items: { $ref: "#/components/schemas/Tool" } }
components:
  schemas:
    Tool:
      type: object
      properties:
        id: { type: integer, readOnly: true }
        name: { type: string, example: Chisel }
        parent: { $ref: "#/components/schemas/Tool" }
`;

const samples: Sample[] = [
  {
    name: "operations, references and samples",
    inputs: { spec: yaml },
    expect: check((spec) => {
      const [op] = spec.operations;
      const sent = JSON.parse(op.request!.sample);
      const got = JSON.parse(op.responses[0].body!.sample);
      return (
        op.method === "POST" &&
        op.parameters[0].name === "id" &&
        !("id" in sent) &&
        sent.name === "Chisel" &&
        got[0].id === 0 &&
        got[0].parent === "(Tool again)"
      );
    }),
  },
  {
    name: "Swagger 2 in JSON",
    inputs: {
      spec: JSON.stringify({
        swagger: "2.0",
        info: { title: "Old" },
        host: "api.example.com",
        basePath: "/v1",
        paths: {
          "/a": {
            post: {
              parameters: [{ in: "body", name: "b", schema: { type: "object", properties: { n: { type: "boolean" } } } }],
              responses: { "204": { description: "Done" } },
            },
          },
        },
      }),
    },
    expect: check((s) => s.servers[0] === "https://api.example.com/v1" && s.operations[0].request!.sample.includes("true")),
  },
  { name: "not a spec", inputs: { spec: "name: x" }, error: "invalid_input" },
  { name: "broken", inputs: { spec: '{"openapi":' }, error: "invalid_input" },
  { name: "empty", inputs: { spec: "" }, error: "invalid_input" },
  {
    name: "versions without quotes",
    inputs: { spec: "openapi: 3.0\ninfo:\n  title: x\n  version: 1.10\npaths: {}" },
    expect: check((s) => s.version === "1.10" && s.spec === "OpenAPI 3.0"),
  },
  {
    name: "a reference with a stray percent sign",
    inputs: { spec: '{"openapi":"3.0.0","paths":{"/a":{"get":{"parameters":[{"$ref":"#/x/%"}]}}}}' },
    expect: check((s) => s.operations.length === 1),
  },
];
export default samples;
