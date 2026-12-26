import { defineTool } from "../../core/contract";

const legacy = [
  { value: "windows-1252", label: "Western (Windows-1252)" },
  { value: "windows-1250", label: "Central European (1250)" },
  { value: "windows-1251", label: "Cyrillic (1251)" },
  { value: "koi8-r", label: "Cyrillic (KOI8-R)" },
  { value: "iso-8859-15", label: "Western (ISO 8859-15)" },
];

export default defineTool({
  slug: "text-encoding",
  ref: "FIL-11",
  name: "Text encoding converter",
  description: "Fix encoding and line endings in text files",
  category: "files",
  aliases: ["utf-8", "utf-16", "charset", "line endings", "crlf to lf", "convert encoding"],
  layout: "files",
  network: "none",
  limits: "Files up to 50 MB",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Text files",
      hint: "Text files",
      accept: ["text/plain", "image/svg+xml", "application/octet-stream"],
      run: "each",
    },
  ],
  options: [
    {
      id: "from",
      type: "choice",
      label: "From",
      default: "auto",
      choices: [
        { value: "auto", label: "Detect" },
        { value: "utf-8", label: "UTF-8" },
        { value: "utf-16le", label: "UTF-16 LE" },
        { value: "utf-16be", label: "UTF-16 BE" },
        ...legacy,
        { value: "windows-1253", label: "Greek (1253)" },
        { value: "windows-1255", label: "Hebrew (1255)" },
        { value: "windows-1256", label: "Arabic (1256)" },
        { value: "shift_jis", label: "Japanese (Shift JIS)" },
        { value: "euc-jp", label: "Japanese (EUC-JP)" },
        { value: "gbk", label: "Chinese (GBK)" },
        { value: "big5", label: "Chinese (Big5)" },
        { value: "euc-kr", label: "Korean (EUC-KR)" },
      ],
    },
    {
      id: "to",
      type: "choice",
      label: "To",
      default: "utf-8",
      choices: [
        { value: "utf-8", label: "UTF-8" },
        { value: "utf-8-bom", label: "UTF-8 with BOM" },
        { value: "utf-16le", label: "UTF-16 LE" },
        { value: "utf-16be", label: "UTF-16 BE" },
        ...legacy,
        { value: "ascii", label: "ASCII" },
      ],
    },
    {
      id: "endings",
      type: "choice",
      label: "Line endings",
      default: "keep",
      choices: [
        { value: "keep", label: "Keep" },
        { value: "lf", label: "LF (Linux, macOS)" },
        { value: "crlf", label: "CRLF (Windows)" },
        { value: "cr", label: "CR (old Mac)" },
      ],
    },
  ],
});
