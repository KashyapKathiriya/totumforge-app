/** Turns a path from an archive or a form into one that cannot leave the folder it is unpacked in. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export function safePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .replace(/^[a-z]:/i, "")
    .split("/")
    .map((part) =>
      part
        .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
        .replace(/[:*?"<>|]/g, "-")
        .replace(/[. ]+$/, ""),
    )
    .filter(Boolean)
    .map((part) => (RESERVED.test(part) || part === "__proto__" ? `_${part}` : part.slice(0, 200)))
    .join("/");
}

/** Adds (2), (3) and so on, because two files cannot share a name. Case is ignored, as on Windows and macOS. */
export function uniqueNames() {
  const taken = new Set<string>();
  return (name: string) => {
    let found = name;
    for (let n = 2; taken.has(found.toLowerCase()); n++) found = name.replace(/(\.[^./]*)?$/, (end) => ` (${n})${end}`);
    taken.add(found.toLowerCase());
    return found;
  };
}
