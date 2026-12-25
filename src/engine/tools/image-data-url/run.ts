import { encodeBase64 } from "../../core/base64";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes, sniffFile } from "../../core/files";
import { byteLength, textOutput } from "../../core/text";

const MAX_BYTES = 5 * 1024 * 1024;
/** Above this, a separate file usually loads faster, because it can be cached. */
const LARGE = 10 * 1024;

const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > MAX_BYTES)
    throw new ToolError("too_large", `${file.name} is ${formatBytes(file.blob.size)}.`, {
      fix: "Use a picture up to 5 MB, or link to the file instead.",
    });
  const sniffed = await sniffFile(file.blob);
  const bytes = new Uint8Array(await file.blob.arrayBuffer());
  const icon = bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0;
  // An SVG with a long comment at the top looks like plain text in the first bytes.
  const svg = sniffed === "image/svg+xml" || (sniffed === "text/plain" && /<svg[\s>]/i.test(new TextDecoder().decode(bytes)));
  const type = icon ? "image/x-icon" : svg ? "image/svg+xml" : sniffed;
  if (!type.startsWith("image/"))
    throw new ToolError("unsupported_format", `${file.name} is not a picture.`, { fix: "Add a PNG, JPEG, WebP, GIF, SVG or ICO file." });

  // SVG is text, so escaping only the few special characters is usually shorter than Base64.
  const escaped =
    type === "image/svg+xml" && options.encode === "shortest"
      ? `data:${type},${new TextDecoder()
          .decode(bytes)
          .trim()
          .replace(/[\r\n\t]+/g, " ")
          .replace(/[%#<>"{}|\\^`]/g, encodeURIComponent)}`
      : null;
  const base64 = `data:${type};base64,${encodeBase64(bytes)}`;
  const url = escaped && escaped.length < base64.length ? escaped : base64;
  const alt = attribute(file.name.replace(/\.[^.]+$/, ""));
  const value = {
    url,
    css: `background-image: url("${url}");`,
    html: `<img src="${attribute(url)}" alt="${alt}">`,
    base64: base64.slice(base64.indexOf(",") + 1),
    markdown: `![${alt.replace(/[[\]]/g, "")}](<${url}>)`,
  }[String(options.as) as "url"];
  const size = byteLength(value);
  const facts = [`${formatBytes(bytes.length)} picture, ${formatBytes(size)} of text`];
  facts.push(bytes.length > LARGE ? "Large for inlining. A linked file can be cached" : "Small enough to inline");
  return { ...textOutput(value, facts), wrap: true };
};
