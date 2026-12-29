import type { OfficeFile } from "../../core/office-zip";

const attributes = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]));
const relations = (xml: string) => [...xml.matchAll(/<Relationship\b[^>]*>/g)].map((match) => ({ tag: match[0], ...attributes(match[0]) })) as Record<string, string>[];
const RELS = "word/_rels/document.xml.rels";
const EMPTY_RELS = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';

/** Everything inside the body, without the settings of its last section. */
function bodyOf(xml: string) {
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? "";
  const last = body.lastIndexOf("<w:sectPr");
  // A section inside a paragraph belongs to that paragraph, and stays.
  return last >= 0 && !body.slice(last).includes("</w:p>") ? [body.slice(0, last), body.slice(last)] : [body, ""];
}

const blocksIn = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}\\b[^>]*?(?:/>|>[\\s\\S]*?</${tag}>)`, "g"))].map((m) => m[0]);

/** Adds the text of each other file to the first one, with its pictures, links, styles and lists. */
export function mergeInto(base: OfficeFile, others: OfficeFile[], breaks: boolean) {
  let document = base.read("word/document.xml");
  let rels = base.read(RELS) || EMPTY_RELS;
  let types = base.read("[Content_Types].xml");
  let styles = base.read("word/styles.xml");
  let numbering = base.read("word/numbering.xml");
  const [first, section] = bodyOf(document);
  let body = first;
  const have = new Set([...styles.matchAll(/w:styleId="([^"]*)"/g)].map((match) => match[1]));
  let dropped = 0;

  others.forEach((other, n) => {
    const tag = `m${n + 1}`;
    let [text] = bodyOf(other.read("word/document.xml"));
    // Headers, footers and notes of the added files have no place to go.
    text = text.replace(/<w:(headerReference|footerReference)\b[^>]*\/>/g, "");
    text = text.replace(/<w:(footnoteReference|endnoteReference|commentReference)\b[^>]*\/>/g, () => (dropped++, ""));
    text = text.replace(/<w:(commentRangeStart|commentRangeEnd|bookmarkStart|bookmarkEnd)\b[^>]*\/>/g, "");

    for (const rel of relations(other.read(RELS))) {
      const used = new RegExp(`(r:(?:embed|id|link|dm|lo|qs|cs))="${rel.Id}"`, "g");
      if (!used.test(text)) continue;
      const id = `${tag}${rel.Id}`;
      let target = rel.Target;
      if (rel.TargetMode !== "External") {
        const from = target.startsWith("/") ? target.slice(1) : `word/${target}`;
        const bytes = other.parts.get(from);
        if (!bytes) continue;
        const name = `${tag}-${from.split("/").pop()}`;
        const folder = from.split("/").slice(1, -1).join("/") || "media";
        base.parts.set(`word/${folder}/${name}`, bytes);
        target = `${folder}/${name}`;
        const extension = name.split(".").pop()!.toLowerCase();
        if (!new RegExp(`Extension="${extension}"`, "i").test(types)) {
          const known = new RegExp(`<Default [^>]*Extension="${extension}"[^>]*/>`, "i").exec(other.read("[Content_Types].xml"))?.[0];
          types = types.replace("</Types>", `${known ?? `<Default Extension="${extension}" ContentType="application/octet-stream"/>`}</Types>`);
        }
      }
      rels = rels.replace(
        "</Relationships>",
        `<Relationship Id="${id}" Type="${rel.Type}" Target="${target}"${rel.TargetMode ? ` TargetMode="${rel.TargetMode}"` : ""}/></Relationships>`,
      );
      text = text.replace(used, `$1="${id}"`);
    }

    // Styles the first file lacks come along. Styles of the same name keep the first file's look.
    for (const style of blocksIn(other.read("word/styles.xml"), "w:style")) {
      const id = /w:styleId="([^"]*)"/.exec(style)?.[1];
      if (id && !have.has(id) && styles) {
        have.add(id);
        styles = styles.replace("</w:styles>", `${style}</w:styles>`);
      }
    }

    // Lists get new numbers, so that they do not carry on from the first file's lists.
    const theirs = other.read("word/numbering.xml");
    if (theirs && numbering) {
      const offset = (n + 1) * 1000;
      const move = (xml: string) =>
        xml
          .replace(/(w:abstractNumId(?:\s+w:val)?=")(\d+)"/g, (_, a: string, id: string) => `${a}${Number(id) + offset}"`)
          .replace(/(<w:num\b[^>]*w:numId=")(\d+)"/g, (_, a: string, id: string) => `${a}${Number(id) + offset}"`)
          .replace(/<w:nsid\b[^>]*\/>/g, "");
      const abstracts = blocksIn(theirs, "w:abstractNum").map(move).join("");
      const nums = blocksIn(theirs, "w:num").map(move).join("");
      const at = numbering.search(/<w:num\b(?![A-Za-z])/);
      numbering =
        at >= 0 ? numbering.slice(0, at) + abstracts + numbering.slice(at) : numbering.replace("</w:numbering>", `${abstracts}</w:numbering>`);
      numbering = numbering.replace("</w:numbering>", `${nums}</w:numbering>`);
      text = text.replace(/(<w:numId w:val=")(\d+)"/g, (_, a: string, id: string) => `${a}${id === "0" ? 0 : Number(id) + offset}"`);
    } else if (theirs) {
      base.write("word/numbering.xml", theirs);
      numbering = theirs;
      rels = rels.replace(
        "</Relationships>",
        '<Relationship Id="mergedNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>',
      );
      types = types.replace(
        "</Types>",
        '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>',
      );
    }

    // Names that the added text uses must be declared on the first file's root.
    const root = /<w:document\b[^>]*>/.exec(other.read("word/document.xml"))?.[0] ?? "";
    for (const [declaration, prefix] of [...root.matchAll(/xmlns:(\w+)="[^"]*"/g)].map((m) => [m[0], m[1]]))
      if (!new RegExp(`<w:document\\b[^>]*xmlns:${prefix}=`).test(document)) document = document.replace("<w:document", `<w:document ${declaration}`);

    body += (breaks ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : "") + text;
  });

  base.write("word/document.xml", document.replace(/<w:body>[\s\S]*<\/w:body>/, () => `<w:body>${body}${section}</w:body>`));
  base.write(RELS, rels);
  base.write("[Content_Types].xml", types);
  if (styles) base.write("word/styles.xml", styles);
  if (numbering) base.write("word/numbering.xml", numbering);
  return { dropped };
}
