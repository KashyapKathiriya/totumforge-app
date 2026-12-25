/** Names for the results of a batch. */

interface Parts {
  /** The name of the file that went in. */
  from: string;
  /** The name the tool gave the result. */
  result: string;
  /** Place in the list, from 1. */
  n: number;
  width?: number;
  height?: number;
}

const split = (name: string) => {
  const [, base, extension] = /^(.+?)(?:\.([^.]*))?$/.exec(name) ?? [, name, ""];
  return { base: base ?? "", extension: extension ?? "" };
};

/** Fills {name}, {ext}, {n}, {width} and {height}. The ending of the result is added when the pattern has none. */
export function applyPattern(pattern: string, { from, result, n, width, height }: Parts): string {
  const { extension } = split(result);
  const values: Record<string, string> = {
    name: split(from).base,
    ext: extension,
    n: String(n),
    width: width === undefined ? "" : String(width),
    height: height === undefined ? "" : String(height),
  };
  const filled = pattern
    .trim()
    .replace(/\{(name|ext|n|width|height)\}/g, (_, key: string) => values[key])
    // Characters that file systems refuse.
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-");
  if (!filled.replace(/[.\s-]/g, "")) return result;
  return !extension || filled.toLowerCase().endsWith(`.${extension.toLowerCase()}`) ? filled : `${filled}.${extension}`;
}

/** Two files can end up with the same name, such as a.png and a.jpg both saved as a.webp. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const { base, extension } = split(name);
    let unique = name;
    for (let n = 2; used.has(unique.toLowerCase()); n++) unique = `${base}-${n}${extension && `.${extension}`}`;
    used.add(unique.toLowerCase());
    return unique;
  });
}
