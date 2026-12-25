import type { Option, OptionValue } from "@/bridge";
import { persisted } from "./persisted";

/**
 * Tools that the user writes in JavaScript. Saved on this device.
 * Nothing in this file runs their code: that only happens in customSandbox.ts, when the user presses Run.
 */
export interface CustomInput {
  /** The name the code reads it by, as in `inputs.text`. */
  id: string;
  label: string;
}
export const OPTION_TYPES = { text: "Text", number: "Whole number", switch: "Switch", choice: "Choice" } as const;
export interface CustomOption extends CustomInput {
  type: keyof typeof OPTION_TYPES;
  /** Kept as typed. A switch is on when this is "true". */
  default: string;
  /** For a choice, separated by commas. */
  choices: string;
}
export interface CustomTool {
  id: string;
  name: string;
  description: string;
  inputs: CustomInput[];
  options: CustomOption[];
  code: string;
}

export const MAX_CUSTOM_TOOLS = 100;
export const MAX_FIELDS = 12;
export const MAX_CODE = 100_000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number) => typeof value === "string" && value.length <= max;

/** A name that code can use after a dot, and that no object already has. */
export const isFieldId = (id: unknown): id is string => typeof id === "string" && /^[A-Za-z_]\w{0,39}$/.test(id) && !(id in {});

const isField = (field: unknown): field is Record<string, unknown> & CustomInput => isObject(field) && isFieldId(field.id) && isText(field.label, 60);
const isOption = (field: unknown) =>
  isField(field) && Object.hasOwn(OPTION_TYPES, String(field.type)) && isText(field.default, 1000) && isText(field.choices, 1000);
const isFields = (fields: unknown, ok: (field: unknown) => boolean) =>
  Array.isArray(fields) &&
  fields.length <= MAX_FIELDS &&
  fields.every(ok) &&
  new Set(fields.map((field: CustomInput) => field.id)).size === fields.length;

export const isCustomTool = (tool: unknown): tool is CustomTool =>
  isObject(tool) &&
  isText(tool.id, 40) &&
  isText(tool.name, 60) &&
  isText(tool.description, 200) &&
  isText(tool.code, MAX_CODE) &&
  isFields(tool.inputs, isField) &&
  isFields(tool.options, isOption);

/** Whether a whole saved list, such as one from an imported file, is sound. */
export const areCustomTools = (value: unknown) => Array.isArray(value) && value.length <= MAX_CUSTOM_TOOLS && value.every(isCustomTool);

export const cleanCustomTools = (value: unknown): CustomTool[] => (Array.isArray(value) ? value.filter(isCustomTool).slice(0, MAX_CUSTOM_TOOLS) : []);

const choicesOf = (text: string) => [...new Set(text.split(",").map((choice) => choice.trim()))].filter(Boolean);

/** The declaration that the usual option controls draw. */
export function toOption({ id, label, type, default: given, choices }: CustomOption): Option {
  const base = { id, label: label || id };
  if (type === "switch") return { ...base, type: "switch", default: given === "true" };
  if (type === "number") return { ...base, type: "range", default: Math.round(Number(given)) || 0, min: -1e9, max: 1e9, typed: true };
  if (type === "choice") {
    const list = choicesOf(choices);
    return {
      ...base,
      type: "choice",
      default: list.includes(given) ? given : (list[0] ?? ""),
      choices: list.map((value) => ({ value, label: value })),
    };
  }
  return { ...base, type: "text", default: given };
}

/** What is on screen for an option, or its default when nothing fitting was chosen. */
export function optionValue(option: Option, value: OptionValue | undefined): OptionValue {
  if (value === undefined || typeof value !== typeof option.default) return option.default;
  if (option.type === "choice" && !option.choices.some((choice) => choice.value === value)) return option.default;
  return value;
}

export const customTools = persisted("totumforge.custom-tools", cleanCustomTools);

/** Saving under the same id replaces the tool in place. False when it could not be kept. */
export function saveCustomTool(tool: CustomTool): boolean {
  if (!isCustomTool(tool)) return false;
  customTools.update((list) =>
    list.some((other) => other.id === tool.id) ? list.map((other) => (other.id === tool.id ? tool : other)) : [...list, tool],
  );
  // `read` comes from storage, so this also notices a full or blocked one.
  return JSON.stringify(customTools.read().find((other) => other.id === tool.id)) === JSON.stringify(tool);
}
export const deleteCustomTool = (id: string) => customTools.update((list) => list.filter((other) => other.id !== id));
