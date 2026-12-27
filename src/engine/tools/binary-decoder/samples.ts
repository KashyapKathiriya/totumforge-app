import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, data: string, value: unknown, options: OptionValues = {}, schema = ""): Sample => ({
  name,
  inputs: { data, schema },
  options,
  expect: JSON.stringify(value, null, 2),
});
const proto = `syntax = "proto3";
package shop;
message Order {
  enum State { NEW = 0; SENT = 1; }
  message Line { string sku = 1; sint32 change = 2; }
  int32 id = 1;
  State state = 2;
  repeated uint32 sizes = 3;
  repeated Line lines = 4;
  map<string, int32> stock = 5;
}`;

const samples: Sample[] = [
  // {"compact":true,"schema":0}, the example on msgpack.org.
  gives("MessagePack map", "82 a7 63 6f 6d 70 61 63 74 c3 a6 73 63 68 65 6d 61 00", { compact: true, schema: 0 }),
  gives("MessagePack from Base64", "lQHM/9H/AMs/+AAAAAAAAMA=", [1, 255, -256, 1.5, null]),
  gives("big integers and timestamps", "92cfffffffffffffffffd6ff00000000", ["18446744073709551615", { $timestamp: "1970-01-01T00:00:00Z" }]),
  // The examples from the Protocol Buffers encoding guide.
  gives("Protobuf varint", "08 96 01", { "1": 150 }),
  gives("Protobuf string and nested message", "12 07 74 65 73 74 69 6e 67 1a 03 08 96 01", { "2": "testing", "3": { "1": 150 } }),
  gives(
    "with a schema",
    "08 07 10 01 1a 03 03 8e 02 22 07 0a 03 61 62 63 10 03 2a 05 0a 01 78 10 05",
    { id: 7, state: "SENT", sizes: [3, 270], lines: [{ sku: "abc", change: -2 }], stock: { x: 5 } },
    {},
    proto,
  ),
  gives("unknown fields stay", "08 01 38 05", { id: 1, "unknown 7": 5 }, { message: "Order" }, proto),
  { name: "takes a file", inputs: { data: { name: "a.bin", blob: new Blob([new Uint8Array([0x91, 0x01])]) } }, expect: "[\n  1\n]" },
  { name: "cut off", inputs: { data: "0896" }, options: { format: "protobuf" }, error: "invalid_input" },
  { name: "cut off MessagePack", inputs: { data: "92 01" }, options: { format: "msgpack" }, error: "invalid_input" },
  { name: "not bytes", inputs: { data: "hello!" }, error: "invalid_input" },
  { name: "wrong schema", inputs: { data: "0a0161", schema: "message A { int32 n = 1; }" }, error: "invalid_input" },
  { name: "empty", inputs: { data: "" }, error: "invalid_input" },
  gives("an address in quotes is not a comment", "0a 01 41", { s: "A" }, { format: "protobuf" }, 'option go_package = "a.com//x"; message A { string s = 1; }'),
];
export default samples;
