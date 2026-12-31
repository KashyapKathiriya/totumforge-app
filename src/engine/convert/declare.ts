/** A tool for every route, and one that takes any file. Built from the format table, so there is no folder per pair. */
import { defineTool, type Option, type ToolDeclaration } from "../core/contract";
import { ROUTES, routeSlug, type Route } from "./graph";

export const ANYTHING = "convert-anything";

const password: Option = { id: "password", type: "text", label: "Password of the PDF", default: "", secret: true, advanced: true };

function optionsOf({ from, to, read, write }: Route): Option[] {
  const options: Option[] = [];
  if (to.id === "jpg" || to.id === "webp" || (from.id === "djvu" && to.id === "pdf") || (from.id === "djvu" && to.id === "cbz"))
    options.push({ id: "quality", type: "range", label: "Quality", default: 85, min: 10, max: 100, unit: "%" });
  if ((to.id === "jpg" || to.id === "bmp") && from.id !== "pdf" && from.id !== "jpg")
    options.push({ id: "background", type: "color", label: "Fill transparent areas", default: "#ffffff", hint: `${to.name} cannot store transparency` });
  if (from.id === "djvu" && read === "image")
    options.push({
      id: "dpi",
      type: "choice",
      label: "Sharpness",
      default: "0",
      choices: [
        { value: "0", label: "As scanned" },
        { value: "150", label: "Good, 150 DPI" },
        { value: "96", label: "Screen, 96 DPI" },
      ],
    });
  if (from.id === "pdf" && read === "image")
    options.push({
      id: "dpi",
      type: "choice",
      label: "Sharpness",
      default: "150",
      choices: [
        { value: "96", label: "Screen, 96 DPI" },
        { value: "150", label: "Good, 150 DPI" },
        { value: "300", label: "Print, 300 DPI" },
      ],
    });
  if (to.id === "pdf" && write === "document")
    options.push({
      id: "paper",
      type: "choice",
      label: "Paper",
      default: "a4",
      choices: [
        { value: "a4", label: "A4" },
        { value: "letter", label: "Letter" },
      ],
    });
  if (from.id === "pdf") options.push(password);
  return options;
}

/** What is lost on the way, said before a file is chosen. */
function limitsOf({ from, to, read, write }: Route): string | undefined {
  if (from.id === "djvu" && read === "image") return "Pages are drawn one at a time, so long books are fine. Words are not kept; a scan has none unless it was recognised";
  if (from.id === "djvu") return "Only books that carry a text layer, which scans usually do not";
  if (read === "document" && write === "document" && from.id === "pdf") return "The layout is worked out from where things stand, so check complex pages. Scans need OCR first";
  if (read === "document" && write === "document") return "Carries headings, text, lists, tables and pictures. Exact page design is not kept";
  if (read === "document" && write === "table") return "Takes the tables and leaves the rest of the text";
  if (from.id === "excel" || from.id === "ods") return "Values only. Formulas are saved as their last results, without styling";
  if (from.id === "gif") return "An animation gives its first frame";
  if (to.id === "gif") return "GIF holds at most 256 colors";
  return undefined;
}

const describe = ({ from, to, read, write }: Route) => {
  if (read === "document" && write === "table") return `Take the tables out of ${from.name} files and save them as ${to.name}`;
  return `Turn ${from.name} files into ${to.name}`;
};

/** "jpg to png" is also "jpeg to png". */
function aliasesOf({ from, to }: Route): string[] {
  const pairs = [from.name, ...from.words].flatMap((a) => [to.name, ...to.words].map((b) => `${a} to ${b}`.toLowerCase()));
  return [...new Set([`${from.name} ${to.name} converter`.toLowerCase(), ...pairs])];
}

function declare(route: Route): ToolDeclaration {
  const { from, to } = route;
  const endings = from.extensions.map((end) => `.${end}`);
  return defineTool({
    slug: routeSlug(route),
    ref: `CNV-${routeSlug(route)}`,
    name: `${from.name} to ${to.name}`,
    description: describe(route),
    category: "convert",
    aliases: aliasesOf(route),
    layout: "files",
    network: "none",
    limits: limitsOf(route),
    manual: route.read !== "image" || from.id === "pdf" || from.id === "djvu",
    inputs: [{ id: "files", kind: "files", label: `${from.name} files`, hint: endings.slice(0, 2).join(" or "), accept: [...from.accept, ...endings], run: "each" }],
    options: optionsOf(route),
  });
}

/** Routes that a hand-made tool of the same name already covers are left to it. */
export function routeTools(taken: readonly ToolDeclaration[]): ToolDeclaration[] {
  const slugs = new Set(taken.map((tool) => tool.slug));
  const names = new Set(taken.map((tool) => tool.name.toLowerCase()));
  return ROUTES.map(declare).filter((tool) => !slugs.has(tool.slug) && !names.has(tool.name.toLowerCase()));
}
