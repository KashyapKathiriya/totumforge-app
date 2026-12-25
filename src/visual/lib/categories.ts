import { tools, type CategoryId, type ToolDeclaration } from "@/bridge";

export interface Category {
  id: CategoryId;
  name: string;
  /** Where space is short. */
  short: string;
  /** What its tools are for. */
  line: string;
}

/** In the order shown. */
const ALL: Category[] = [
  { id: "developer", name: "Developer", short: "Developer", line: "Format, compare, decode and test code" },
  { id: "text", name: "Text and writing", short: "Text", line: "Count, clean and reshape words" },
  { id: "data", name: "Data", short: "Data", line: "Tables, lists and exports" },
  { id: "pdf", name: "PDF and documents", short: "PDF", line: "Join, split and turn pages into pictures" },
  { id: "images", name: "Images", short: "Images", line: "Convert, resize and clean photos" },
  { id: "design", name: "Color and design", short: "Color", line: "Pick, convert and check colors" },
  { id: "security", name: "Security", short: "Security", line: "Passwords and hashes" },
  { id: "files", name: "Files", short: "Files", line: "Rename, compare and pack files" },
  { id: "calculate", name: "Convert and calculate", short: "Calculate", line: "Units, dates and sums" },
  { id: "media", name: "Audio and video", short: "Media", line: "Trim, convert and record" },
  { id: "everyday", name: "Everyday and business", short: "Everyday", line: "Small jobs from the week" },
  { id: "ai", name: "AI", short: "AI", line: "Read images, and use a model you connect" },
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
];
export const rank = ({ slug }: ToolDeclaration) => POPULAR.indexOf(slug) + 1 || Infinity;
const byUse = (a: ToolDeclaration, b: ToolDeclaration) => (rank(a) === rank(b) ? a.name.localeCompare(b.name) : rank(a) - rank(b));
export const toolsIn = (id: CategoryId) => tools.filter((tool) => tool.category === id).sort(byUse);
/** Empty categories stay hidden. */
export const categories = ALL.filter((category) => toolsIn(category.id).length);
export const getCategory = (id: string) => ALL.find((category) => category.id === id)!;

/** Headings inside a category that has too many tools for one list. */
export const jobGroups: Partial<Record<CategoryId, { id: string; name: string; tools: string[] }[]>> = {
  developer: [
    { id: "json", name: "JSON", tools: "json-formatter json-diff json-path json-schema json-to-types json-ld-builder" },
    { id: "encode", name: "Encode and decode", tools: "base-encoder base64-converter url-encoder url-parser query-string escape-text html-entities jwt-decoder binary-decoder" },
    { id: "code", name: "Code and web", tools: "code-formatter code-minifier code-playground code-image html-to-jsx svg-to-component sql-formatter xml-formatter mermaid-editor meta-tags robots-sitemap campaign-link" },
    { id: "test", name: "Test and inspect", tools: "regex-tester text-diff har-viewer openapi-viewer curl-converter http-reference user-agent keycode-viewer subnet-calculator" },
    { id: "system", name: "Git, IDs and system", tools: "commit-message git-reference gitignore-builder semver uuid-generator id-generator env-converter cron-helper timestamp-converter unix-permissions" },
  ].map((group) => ({ ...group, tools: group.tools.split(" ") })),
};

/** "JSON formatter" is just "JSON" where space is short. */
export const shortName = (tool: ToolDeclaration) => tool.name.replace(/ (formatter|converter|encoder|generator)$/, "");
