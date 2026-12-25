import { ToolError } from "../../core/contract";

export interface Entry {
  title: string;
  /** Dates or a place, set against the right edge. */
  side: string;
  text: string[];
  bullets: string[];
}
export interface Section {
  title: string;
  entries: Entry[];
}
export interface Resume {
  name: string;
  headline: string;
  contact: string[];
  summary: string[];
  sections: Section[];
}

const HELP = "Start with # and your name, then ## for each section.";
const bad = (message: string, fix = HELP) => new ToolError("invalid_input", message, { fix });
const split = (line: string) =>
  line
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
const blank = (title = "", side = ""): Entry => ({ title, side, text: [], bullets: [] });

/**
 * # Name, then a headline, then contact parts split by |.
 * ## starts a section, ### an entry (its part after the last | goes to the right), and - a bullet.
 */
function fromText(source: string): Resume {
  const resume: Resume = { name: "", headline: "", contact: [], summary: [], sections: [] };
  let section: Section | undefined;
  let entry: Entry | undefined;
  for (const raw of source.split(/\r\n?|\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading?.[1] === "#") {
      if (resume.name) throw bad("There are two names.", "Use one # line, and ## for sections.");
      resume.name = heading[2];
    } else if (heading?.[1] === "##") {
      section = { title: heading[2], entries: [] };
      resume.sections.push(section);
      entry = undefined;
    } else if (heading) {
      if (!section) throw bad(`"${heading[2]}" is not in a section.`, "Put a ## line above it.");
      const parts = heading[2].split("|").map((part) => part.trim());
      const side = parts.length > 1 ? parts.pop()! : "";
      entry = blank(parts.join(" | "), side);
      section.entries.push(entry);
    } else if (!section) {
      if (line.includes("|") || /@|^https?:|^\+?[\d ()-]{7,}$/.test(line)) resume.contact.push(...split(line));
      else if (!resume.headline) resume.headline = line;
      else resume.summary.push(line);
    } else {
      if (!entry) section.entries.push((entry = blank()));
      const bullet = /^[-*•]\s+(.*)$/.exec(line);
      if (bullet) entry.bullets.push(bullet[1]);
      else entry.text.push(line);
    }
  }
  return resume;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const word = (value: unknown) => (typeof value === "string" ? value : "");
const words = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const objects = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : []);

/** The JSON that this tool writes, read back. */
function fromJson(source: string): Resume {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    throw bad("The JSON cannot be read.", `Check it for a missing comma or quote. ${error instanceof Error ? error.message : ""}`.trim());
  }
  if (!isObject(data) || !Array.isArray(data.sections))
    throw bad("This is not resume JSON from this tool.", 'It needs "name" and "sections". Save one as JSON to see the shape.');
  return {
    name: word(data.name),
    headline: word(data.headline),
    contact: words(data.contact),
    summary: words(data.summary),
    sections: objects(data.sections).map((section) => ({
      title: word(section.title),
      entries: objects(section.entries).map((entry) => ({
        title: word(entry.title),
        side: word(entry.side),
        text: words(entry.text),
        bullets: words(entry.bullets),
      })),
    })),
  };
}

export function readResume(source: string): Resume {
  if (!source.trim()) throw bad("There is nothing to build from.");
  if (source.length > 60_000) throw new ToolError("too_large", "That is too long for a resume.", { fix: "Keep it under 60,000 characters." });
  const resume = source.trimStart().startsWith("{") ? fromJson(source) : fromText(source);
  if (!resume.name) throw bad("The resume has no name.");
  return resume;
}
