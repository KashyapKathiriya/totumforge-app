import { DEFAULT_LIBRARY } from "./library";
import { tools, type CategoryId, type ToolDeclaration } from "@/bridge";

export interface Category {
  id: CategoryId;
  name: string;
}

/** In the order shown. */
const ALL: Category[] = [
  { id: "developer", name: "Developer" },
  { id: "text", name: "Text and writing" },
  { id: "data", name: "Data" },
  { id: "pdf", name: "PDF and documents" },
  { id: "images", name: "Images" },
  { id: "design", name: "Color and design" },
  { id: "security", name: "Security" },
  { id: "files", name: "Files" },
  { id: "calculate", name: "Convert and calculate" },
  { id: "media", name: "Audio and video" },
  { id: "everyday", name: "Everyday and business" },
  { id: "ai", name: "Local AI" },
];

export const toolsIn = (id: CategoryId) => tools.filter((tool) => tool.category === id);
/** Empty categories stay hidden. */
export const categories = ALL.filter((category) => toolsIn(category.id).length);
export const getCategory = (id: string) => ALL.find((category) => category.id === id)!;

/** Categories that belong to one kind of job. The home page and the menu show these. */
export interface Job {
  id: string;
  short: string;
  name: string;
  line: string;
  tools: ToolDeclaration[];
}
const JOBS: (Omit<Job, "tools"> & { categories: CategoryId[] })[] = [
  {
    id: "code",
    short: "Code",
    name: "Code and data",
    line: "Turn what a machine wrote into something you can read, and back.",
    categories: ["developer", "data"],
  },
  {
    id: "words",
    short: "Words",
    name: "Words and secrets",
    line: "Count them, tidy them, or make ones nobody can guess.",
    categories: ["text", "security"],
  },
  {
    id: "files",
    short: "Files",
    name: "Files and photos",
    line: "Join, shrink and read them without sending them anywhere.",
    categories: ["images", "pdf", "ai", "files", "media"],
  },
  {
    id: "numbers",
    short: "Numbers",
    name: "Numbers and color",
    line: "Convert, work out and pick, for the small sums of the day.",
    categories: ["calculate", "design", "everyday"],
  },
];
/** The tools people reach for most come first. */
const rank = ({ slug }: ToolDeclaration) => DEFAULT_LIBRARY.bench.indexOf(slug) + 1 || Infinity;
const byUse = (a: ToolDeclaration, b: ToolDeclaration) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b));
export const jobs: Job[] = JOBS.map(({ categories, ...job }) => ({ ...job, tools: categories.flatMap(toolsIn).sort(byUse) })).filter(
  (job) => job.tools.length,
);

/** "JSON formatter" is just "JSON" where space is short. */
export const shortName = (tool: ToolDeclaration) => tool.name.replace(/ (formatter|converter|encoder|generator)$/, "");
