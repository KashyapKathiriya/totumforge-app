import type { Output, Sample } from "../../core/contract";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
const given = (part: BlobPart, name = "a.png") => ({ files: [{ name, blob: new Blob([part]) }] });
const is = (wanted: string) => (output: Output) => {
  if (output.kind !== "text" || output.value !== wanted) throw new Error(`Got ${JSON.stringify(output)}`);
};

const samples: Sample[] = [
  { name: "data URL", inputs: given(PNG), expect: is("data:image/png;base64,iVBORw0KGgo=") },
  { name: "CSS", inputs: given(PNG), options: { as: "css" }, expect: is('background-image: url("data:image/png;base64,iVBORw0KGgo=");') },
  {
    name: "HTML",
    inputs: given(PNG, "my logo.png"),
    options: { as: "html" },
    expect: is('<img src="data:image/png;base64,iVBORw0KGgo=" alt="my logo">'),
  },
  { name: "Base64 only", inputs: given(PNG), options: { as: "base64" }, expect: is("iVBORw0KGgo=") },
  {
    name: "SVG stays readable",
    inputs: given('<svg a="#1">a longer title here</svg>', "a.svg"),
    expect: is("data:image/svg+xml,%3Csvg a=%22%231%22%3Ea longer title here%3C/svg%3E"),
  },
  { name: "rejects text", inputs: given("hello"), error: "unsupported_format" },
  { name: "rejects an empty file", inputs: given(""), error: "unsupported_format" },
  { name: "rejects a huge file", inputs: given(new Uint8Array(6 * 1024 * 1024)), error: "too_large" },
];
export default samples;
