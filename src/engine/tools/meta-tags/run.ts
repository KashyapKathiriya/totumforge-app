import { ToolError, type RunTool } from "../../core/contract";
import { escapeXml } from "../../core/svg-doc";

/** Lengths that search results and share cards usually show in full. They cut by width, so these are guides. */
const LIMITS = { title: [30, 60], description: [70, 160] } as const;

export const run: RunTool = (inputs) => {
  const value = (id: string) =>
    String(inputs[id] ?? "")
      .replace(/\s+/g, " ")
      .trim();
  const title = value("title");
  const description = value("description");
  if (!title) throw new ToolError("invalid_input", "A title is missing.", { fix: "Write the title of the page." });
  if (title.length + description.length > 2000)
    throw new ToolError("too_large", "This is far too long for meta tags.", { fix: "Shorten the title and description." });
  for (const [id, label] of [
    ["url", "Page address"],
    ["image", "Image address"],
  ]) {
    const address = value(id);
    if (address && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(address))
      throw new ToolError("invalid_input", `${label} is not a full web address.`, { fix: "Start it with https://." });
  }
  const site = value("site");
  const handle = value("handle").replace(/^@/, "");
  if (handle && !/^\w{1,15}$/.test(handle))
    throw new ToolError("invalid_input", "That is not an X handle.", { fix: "Use up to 15 letters, digits or underscores." });
  const image = value("image");

  const tag = (kind: "name" | "property", name: string, content: string) =>
    content ? `<meta ${kind}="${name}" content="${escapeXml(content)}">` : "";
  const lines = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeXml(title)}</title>`,
    tag("name", "description", description),
    value("url") && `<link rel="canonical" href="${escapeXml(value("url"))}">`,
    tag("property", "og:type", value("type") || "website"),
    tag("property", "og:title", title),
    tag("property", "og:description", description),
    tag("property", "og:url", value("url")),
    tag("property", "og:image", image),
    tag("property", "og:image:alt", image ? value("alt") : ""),
    tag("property", "og:site_name", site),
    tag("name", "twitter:card", image && value("card") !== "summary" ? "summary_large_image" : "summary"),
    tag("name", "twitter:site", handle ? `@${handle}` : ""),
  ].filter(Boolean);

  const checks = (["title", "description"] as const).map((key) => {
    const text = key === "title" ? title : description;
    const length = [...text].length;
    const [min, max] = LIMITS[key];
    const verdict = !length ? "missing" : length < min ? "short" : length > max ? "likely to be cut off" : "good";
    return `${key === "title" ? "Title" : "Description"} ${length} of ${max}: ${verdict}`;
  });
  if (!image) checks.push("No image: shares will show text only");
  return { kind: "text", value: lines.join("\n"), format: "plain", facts: checks };
};
