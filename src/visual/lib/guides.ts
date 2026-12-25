/** Short how-to articles. Each is about one job with one tool, and says only what that tool does. */
export interface Guide {
  slug: string;
  title: string;
  /** The tool the guide uses. Its category is the guide's category. */
  tool: string;
  summary: string;
  sections: { heading: string; text?: string; steps?: string[]; code?: string }[];
}

export const GUIDES: Guide[] = [
  {
    slug: "format-and-check-json",
    title: "Format and check JSON",
    tool: "json-formatter",
    summary: "Make a one-line response readable, and find what breaks it.",
    sections: [
      {
        heading: "Make it readable",
        steps: ["Paste the JSON into the input.", "Pick an indent: 2, 4 or Tab.", "Switch the output to Tree to fold large objects."],
      },
      {
        heading: "Find the error",
        text: "The error message points to the line. The usual causes are a trailing comma, single quotes and names without quotes.",
        code: "{ 'name': 'Mara', }    wrong\n{ \"name\": \"Mara\" }     right",
      },
      {
        heading: "Compare two versions",
        text: "Turn on Sort keys for both, then compare them with JSON diff, so that a different key order does not show as a change.",
      },
    ],
  },
  {
    slug: "read-a-jwt",
    title: "Read a JWT without sending it anywhere",
    tool: "jwt-decoder",
    summary: "See what a token says and when it expires, on your own device.",
    sections: [
      {
        heading: "Read the token",
        steps: ["Paste the token into the input.", "Read the header, the claims and the expiry time."],
      },
      {
        heading: "Check the signature",
        text: "Reading a token does not prove who made it. Add the shared secret for HS tokens, or the public key for the others, and the tool says whether the signature matches. The key stays on this device.",
      },
      {
        heading: "Keep tokens private",
        text: "A token can sign someone in. This tool is never recorded in history. Avoid pasting live tokens into sites that send them to a server.",
      },
    ],
  },
  {
    slug: "test-a-regular-expression",
    title: "Test a regular expression",
    tool: "regex-tester",
    summary: "Try a pattern on real text before it goes into your code.",
    sections: [
      {
        heading: "Try the pattern",
        steps: [
          "Paste some real text.",
          "Type the pattern.",
          "Under Show, choose matches, groups, the text after replacing, or an explanation.",
        ],
      },
      { heading: "Flags", text: "All matches is flag g and Ignore case is flag i. The rest are under More options." },
      { heading: "A start", text: "This finds dates written as year, month and day.", code: "\\d{4}-\\d{2}-\\d{2}" },
    ],
  },
  {
    slug: "shrink-a-pdf-for-email",
    title: "Shrink a PDF for email",
    tool: "pdf-compress",
    summary: "Make a heavy PDF small enough to attach.",
    sections: [
      {
        heading: "Shrink it",
        steps: [
          "Add the PDF.",
          "Keep Shrink pictures on and start with Screen, 150 DPI.",
          "Run the tool, then download the result and look through it.",
        ],
      },
      {
        heading: "Still too large",
        text: "Choose Small, 96 DPI or lower the picture quality. A file that is mostly text may not get much smaller, because the savings come mostly from pictures.",
      },
    ],
  },
  {
    slug: "merge-and-reorder-pages",
    title: "Merge PDF files",
    tool: "pdf-merge",
    summary: "Join several files in your order, whole or only some pages.",
    sections: [
      {
        heading: "Join the files",
        steps: ["Add two or more PDF files.", "Put them in the order you want.", "Name the result, run the tool and download it."],
      },
      { heading: "Only some pages", text: "Each file has a Pages box. Leave it empty for all of them, or write ranges.", code: "1-3, 8" },
      { heading: "Find your way", text: "Add a bookmark for each file is on by default, so a reader can jump to where each one starts." },
    ],
  },
  {
    slug: "remove-text-from-a-pdf",
    title: "Remove text from a PDF for good",
    tool: "pdf-redact",
    summary: "A black box on top is not enough. Remove what is under it.",
    sections: [
      {
        heading: "Mark and remove",
        steps: [
          "Open the PDF.",
          "Type the words to remove, one on each line, or drag over the page to mark an area.",
          "Choose Redact and download.",
        ],
      },
      {
        heading: "Check the result",
        text: "Every page of the result is a picture, so its text can no longer be selected or searched. A found word blacks out the whole run of text that holds it. Look through every page before you share the file.",
      },
    ],
  },
  {
    slug: "remove-location-from-photos",
    title: "Remove location data from photos",
    tool: "image-metadata-remover",
    summary: "Photos can say where and when they were taken. Take that out before sharing.",
    sections: [
      {
        heading: "Clean the photos",
        steps: ["Add JPEG, PNG or WebP files.", "Run the tool.", "Download the cleaned copies and share those, not the originals."],
      },
      {
        heading: "Colors",
        text: "Keep the color profile is on by default. Without it some photos look paler.",
      },
      { heading: "What it does not hide", text: "Signs, faces and places you can see in the picture are still there." },
    ],
  },
  {
    slug: "pick-an-image-format",
    title: "Pick the right image format",
    tool: "image-converter",
    summary: "WebP, JPEG or PNG, and when to use each.",
    sections: [
      {
        heading: "Which one",
        text: "WebP suits most pictures on the web and is usually the smallest. JPEG suits photos that must open everywhere. PNG suits screenshots, logos and anything with sharp edges.",
      },
      { heading: "Transparency", text: "JPEG cannot store it. Pick a color to fill those areas, or use PNG or WebP." },
      { heading: "Convert", steps: ["Add the images.", "Choose Save as, and the quality for WebP or JPEG.", "Run, then compare before and after."] },
    ],
  },
  {
    slug: "make-a-social-picture",
    title: "Make a picture for a social post",
    tool: "social-image",
    summary: "A titled picture at the right size for where it will be posted.",
    sections: [
      {
        heading: "Make it",
        steps: ["Type a title, and a subtitle or footer if you like.", "Choose the size and a template.", "Set the colors, then download."],
      },
      { heading: "Stay inside the frame", text: "Turn on Show the safe area while you work, and turn it off before you download." },
    ],
  },
];
