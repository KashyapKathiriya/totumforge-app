import { tools, type CategoryId, type ToolDeclaration } from "@/bridge";

export interface Category {
  id: CategoryId;
  name: string;
  /** The heading a search result shows. */
  title: string;
  /** Where space is short. */
  short: string;
  /** What its tools are for. */
  line: string;
}

/** In the order shown. */
const ALL: Category[] = [
  { id: "convert", name: "File conversion", title: "File conversion tools", short: "Convert", line: "Turn one kind of file into another" },
  { id: "diagram", name: "Diagrams and boards", title: "Diagram and board tools", short: "Diagrams", line: "Map ideas and draw how things connect" },
  { id: "developer", name: "Developer", title: "Developer tools", short: "Developer", line: "Format, compare, decode and test code" },
  { id: "text", name: "Text and writing", title: "Text and writing tools", short: "Text", line: "Count, clean and reshape words" },
  { id: "data", name: "Data", title: "Data tools", short: "Data", line: "Tables, lists and exports" },
  { id: "pdf", name: "PDF and documents", title: "PDF and document tools", short: "PDF", line: "Join, split and turn pages into pictures" },
  { id: "images", name: "Images", title: "Image tools", short: "Images", line: "Convert, resize and clean photos" },
  { id: "design", name: "Color and design", title: "Color and design tools", short: "Color", line: "Pick, convert and check colors" },
  { id: "security", name: "Security", title: "Security tools", short: "Security", line: "Passwords and hashes" },
  { id: "files", name: "Files", title: "File tools", short: "Files", line: "Rename, compare and pack files" },
  { id: "calculate", name: "Convert and calculate", title: "Converters and calculators", short: "Calculate", line: "Units, dates and sums" },
  { id: "media", name: "Audio and video", title: "Audio and video tools", short: "Media", line: "Trim, convert and record" },
  { id: "everyday", name: "Everyday and business", title: "Everyday and business tools", short: "Everyday", line: "Small jobs from the week" },
  { id: "ai", name: "AI", title: "AI tools", short: "AI", line: "Read images, and use a model you connect" },
];

/** The tools people reach for most come first. The rest follow in the order of the alphabet. */
export const POPULAR = [
  "json-formatter",
  "word-counter",
  "pdf-merge",
  "image-converter",
  "color-converter",
  "password-generator",
  "qr-code-generator",
  "convert-anything",
];
export const rank = ({ slug }: ToolDeclaration) => POPULAR.indexOf(slug) + 1 || Infinity;
const byUse = (a: ToolDeclaration, b: ToolDeclaration) => (rank(a) === rank(b) ? a.name.localeCompare(b.name) : rank(a) - rank(b));
export const toolsIn = (id: CategoryId) => tools.filter((tool) => tool.category === id).sort(byUse);
/** Empty categories stay hidden. */
export const categories = ALL.filter((category) => toolsIn(category.id).length);
export const getCategory = (id: string) => ALL.find((category) => category.id === id)!;

/** Headings inside a category that has too many tools for one list. */
const routesFrom = (...formats: string[]) =>
  tools.filter((tool) => tool.ref.startsWith("CNV-") && formats.some((format) => tool.slug.startsWith(`${format}-to-`))).map((tool) => tool.slug);

export const jobGroups: Partial<Record<CategoryId, { id: string; name: string; tools: string[] }[]>> = {
  convert: [
    { id: "any", name: "Any file", tools: ["convert-anything"] },
    { id: "documents", name: "From documents and PDF", tools: routesFrom("pdf", "word", "odt", "rtf", "powerpoint", "epub", "fb2", "mobi", "azw3", "cbz", "cbr", "markdown", "html", "text") },
    { id: "sheets", name: "From spreadsheets, contacts and calendars", tools: routesFrom("excel", "ods", "csv", "tsv", "vcard", "ics") },
    { id: "data", name: "From data", tools: routesFrom("json", "yaml", "toml", "xml", "ini", "ndjson") },
    { id: "pictures", name: "From pictures", tools: routesFrom("png", "jpg", "webp", "avif", "gif", "bmp", "heic", "ico") },
    { id: "other", name: "From subtitles, maps and archives", tools: routesFrom("srt", "vtt", "ass", "sbv", "lrc", "geojson", "kml", "gpx", "zip", "tar", "tgz") },
  ],
  developer: [
    { id: "json", name: "JSON", tools: "json-formatter json-diff json-path json-schema json-to-types json-ld-builder" },
    { id: "encode", name: "Encode and decode", tools: "base-encoder base64-converter url-encoder url-parser query-string escape-text html-entities jwt-decoder binary-decoder" },
    { id: "code", name: "Code and web", tools: "code-formatter code-minifier code-playground code-image html-to-jsx svg-to-component sql-formatter xml-formatter meta-tags robots-sitemap campaign-link" },
    { id: "test", name: "Test and inspect", tools: "regex-tester text-diff har-viewer openapi-viewer api-client sql-playground code-sandbox curl-converter http-reference user-agent keycode-viewer subnet-calculator" },
    { id: "system", name: "Git, IDs and system", tools: "commit-message git-reference gitignore-builder semver uuid-generator id-generator env-converter cron-helper timestamp-converter unix-permissions" },
  ].map((group) => ({ ...group, tools: group.tools.split(" ") })),
};

/** "JSON formatter" is just "JSON" where space is short. */
export const shortName = (tool: ToolDeclaration) => tool.name.replace(/ (formatter|converter|encoder|generator)$/, "");
