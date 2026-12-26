import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "binary-decoder",
  ref: "DEV-44",
  name: "Protobuf and MessagePack decoder",
  description: "Read binary messages as JSON",
  category: "developer",
  aliases: ["protobuf decoder", "msgpack", "messagepack", "decode raw", "grpc", "binary to json"],
  layout: "transform",
  network: "none",
  limits: "Up to 2 MB of data",
  inputs: [
    {
      id: "data",
      kind: "text",
      label: "Data",
      placeholder: "Hex, Base64 or a dropped file",
      sample: "82 a4 6e 61 6d 65 a6 63 68 69 73 65 6c a5 73 69 7a 65 73 93 06 0c 19",
      format: "code",
      acceptsFile: true,
      keepFile: true,
    },
    {
      id: "schema",
      kind: "text",
      label: "Protobuf schema",
      placeholder: "Optional .proto text",
      sample: "",
      format: "code",
      optional: true,
      when: { option: "format", is: ["auto", "protobuf"] },
    },
  ],
  options: [
    {
      id: "format",
      type: "choice",
      label: "Format",
      default: "auto",
      choices: [
        { value: "auto", label: "Guess" },
        { value: "msgpack", label: "MessagePack" },
        { value: "protobuf", label: "Protobuf" },
      ],
    },
    {
      id: "encoding",
      type: "choice",
      label: "Pasted as",
      default: "auto",
      choices: [
        { value: "auto", label: "Guess" },
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
      ],
    },
    {
      id: "message",
      type: "text",
      label: "Message name",
      default: "",
      mono: true,
      placeholder: "The first one in the schema",
      when: { option: "format", is: ["auto", "protobuf"] },
    },
  ],
});
