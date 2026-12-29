import { writeWorkbook } from "../../core/xlsx-write";

const date = (text: string, serial: number) => ({ kind: "date" as const, text, serial });

export const sampleFiles = async () => [
  {
    name: "stock.xlsx",
    blob: new Blob([
      writeWorkbook([
        {
          name: "Stock",
          rows: [
            ["part", "quantity", "price", "checked"],
            ["Bar clamp", 4, 12.5, date("2026-03-09", 46090)],
            ["Block plane", 1, 48, date("2026-04-02", 46114)],
          ],
        },
        {
          name: "Suppliers",
          rows: [
            ["name", "city"],
            ["Ash & Co", "York"],
          ],
        },
      ]),
    ]),
  },
];
