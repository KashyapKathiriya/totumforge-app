import type { ToolDeclaration } from "@/bridge";

/** "Indent" reads as "indent" inside a sentence, and "URL" stays as it is. */
const inSentence = (label: string) => (/^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label);
const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);

/** Three short steps, from what the tool declares. A tool with a screen of its own explains itself there. */
export function howTo(tool: ToolDeclaration): string[] {
  if (tool.layout === "view") return [];
  const input = tool.inputs[0];
  const options = tool.options.filter((option) => !option.advanced).slice(0, 3);
  const start = !input
    ? "A result is made as soon as the page opens."
    : input.kind === "files"
      ? "Choose your files, drop them on the page or paste them."
      : input.field
        ? "Fill in the fields, or try the sample."
        : `Type or paste your ${list(tool.inputs.map((each) => inSentence(each.label)))}, or open a file.`;
  const set = options.length ? [`Set the options: ${list(options.map((option) => inSentence(option.label)))}.`] : [];
  const end =
    input?.kind === "files"
      ? "Run the tool, then download or copy the result."
      : tool.sensitive
        ? "Copy the result or download it."
        : "Copy the result, download it, or send it to another tool.";
  return [start, ...set, end];
}

export function questions(tool: ToolDeclaration): [string, string][] {
  const { network, asset } = tool;
  const upload =
    tool.slug === "api-client"
      ? "Only what you send. A request goes from your browser straight to the address you typed, when you press Send or Connect. Collections are kept in this browser."
      : network === "data"
      ? "Yes. This tool sends your input to the model server you choose, and only when you run it."
      : network === "shared"
        ? "Only if you share it. It is saved in this browser. When you share, changes are encrypted on your device and passed to the people with your link. An encrypted copy may be kept online until you stop sharing, so the link works when you are away. The server cannot read it."
        : tool.slug === "text-to-speech"
        ? "No, unless you turn on online voices. Those send the text to the company that provides the voice."
        : "No. The work happens in your browser, and what you put in is not sent anywhere.";
  const offline =
    network === "data"
      ? "Only if the server you use runs on your own computer or network."
      : network === "assets"
        ? `Yes, after it has downloaded ${asset ? `${asset.name.toLowerCase()} (${asset.size})` : "its engine"} once.`
        : "Yes, once you have opened it.";
  const found: [string, string][] = [
    ["Is my data uploaded?", upload],
    ["Does it work offline?", offline],
  ];
  if (tool.limits) found.push(["How large can my files be?", `${tool.limits}. Very large files also depend on how much memory your device has.`]);
  if (tool.layout !== "view" && tool.options.length)
    found.push(["Can I keep my settings?", "Yes. Save them as a preset under Options. Passwords and other secrets are never saved."]);
  if (tool.sensitive) found.push(["Is it kept in history?", "No. This tool is never recorded in history."]);
  return found;
}
