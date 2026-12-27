import { strToU8, zipSync } from "fflate";
import type { OptionValues, Sample } from "../../core/contract";

const list = "src/app/page.tsx\nsrc/app/layout.tsx\nsrc/lib/\nnode_modules/react/index.js\nREADME.md";
const gives = (name: string, options: OptionValues, expect: string, paths = list): Sample => ({ name, inputs: { paths }, options, expect });

const samples: Sample[] = [
  gives("tree", {}, ".\n├── src/\n│   ├── app/\n│   │   ├── layout.tsx\n│   │   └── page.tsx\n│   └── lib/\n└── README.md"),
  gives("depth", { depth: 1 }, ".\n├── src/\n└── README.md"),
  gives("Markdown, folders only", { style: "markdown", foldersOnly: true }, "- src/\n  - app/\n  - lib/"),
  gives("ignore rules", { style: "ascii", ignore: "src/app, node_modules/, *.md" }, ".\n`-- src/\n    `-- lib/"),
  {
    name: "reads a ZIP",
    inputs: { paths: { name: "a.zip", blob: new Blob([zipSync({ "a/b.txt": strToU8("x") }) as Uint8Array<ArrayBuffer>]) } },
    expect: ".\n└── a/\n    └── b.txt",
  },
  gives("Windows paths", { ignore: "" }, ".\n└── a/\n    └── b.txt", "a\\b.txt"),
  { name: "empty", inputs: { paths: " \n " }, error: "invalid_input" },
  { name: "all ignored", inputs: { paths: "node_modules/x" }, error: "invalid_input" },
  gives("reads a drawn tree", {}, ".\n├── src/\n│   └── page.tsx\n└── README.md", ".\n├── src\n│   └── page.tsx\n└── README.md\n\n1 directory, 2 files"),
];
export default samples;
