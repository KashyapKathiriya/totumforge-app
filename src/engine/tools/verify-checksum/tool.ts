import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "verify-checksum",
  ref: "SEC-05",
  name: "Verify checksum",
  description: "Check a file against its published hash",
  category: "security",
  aliases: ["verify download", "sha256sum", "md5sum", "integrity check", "compare hash"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "file",
      kind: "text",
      label: "Text or file",
      placeholder: "Drop the downloaded file, or type text",
      sample: "The quick brown fox jumps over the lazy dog",
      format: "wrap",
      acceptsFile: true,
      keepFile: true,
    },
    {
      id: "expected",
      kind: "text",
      label: "Expected hash",
      placeholder: "Paste the published hash or a SHA256SUMS file",
      sample: "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592",
      format: "code",
    },
  ],
  options: [],
});
