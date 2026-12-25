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
  { id: "ai", name: "Local AI", short: "Local AI", line: "Models that run on this device" },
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

/** Categories that belong to one kind of job. The home page has a band for each. */
export interface Job {
  id: string;
  name: string;
  line: string;
  categories: Category[];
}
const JOBS: (Omit<Job, "categories"> & { categories: CategoryId[] })[] = [
  {
    id: "code",
    name: "Code and data",
    line: "Turn what a machine wrote into something you can read, and back.",
    categories: ["developer", "data"],
  },
  {
    id: "words",
    name: "Words and secrets",
    line: "Count them, tidy them, or make ones nobody can guess.",
    categories: ["text", "security"],
  },
  {
    id: "files",
    name: "Files and photos",
    line: "Join, shrink and read them without sending them anywhere.",
    categories: ["images", "pdf", "ai", "files", "media"],
  },
  {
    id: "numbers",
    name: "Numbers and color",
    line: "Convert, work out and pick, for the small sums of the day.",
    categories: ["calculate", "design", "everyday"],
  },
];
export const jobs: Job[] = JOBS.map((job) => ({ ...job, categories: categories.filter(({ id }) => job.categories.includes(id)) })).filter(
  (job) => job.categories.length,
);

/** "JSON formatter" is just "JSON" where space is short. */
export const shortName = (tool: ToolDeclaration) => tool.name.replace(/ (formatter|converter|encoder|generator)$/, "");
