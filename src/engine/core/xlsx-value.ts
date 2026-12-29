export type DateKind = "date" | "datetime" | "time";
/** A spreadsheet cell. A date is kept as ISO text, marked so that each output can write it its own way. */
export type Value = string | number | boolean | { kind: DateKind | "duration"; text: string; serial: number } | null;
