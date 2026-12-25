import { ToolError } from "./contract";
import type { Json } from "./json";

/** What has been seen at one place in a set of JSON values. Nothing set means nothing was seen. */
export interface Shape {
  nil?: boolean;
  bool?: boolean;
  int?: boolean;
  float?: boolean;
  /** A whole number outside 32 bits. */
  big?: boolean;
  text?: boolean;
  object?: { seen: number; fields: Map<string, { shape: Shape; seen: number }> };
  list?: Shape;
}

const DEEPEST = 100;

/** Folds a value into a shape, so that every item of a list adds to one description. */
export function addValue(shape: Shape, value: Json, depth = 0): Shape {
  if (depth > DEEPEST)
    throw new ToolError("too_large", `The JSON is nested more than ${DEEPEST} levels deep.`, { fix: "Paste a smaller part of it." });
  if (value === null) shape.nil = true;
  else if (typeof value === "boolean") shape.bool = true;
  else if (typeof value === "string") shape.text = true;
  else if (typeof value === "number") {
    if (!Number.isInteger(value)) shape.float = true;
    else {
      shape.int = true;
      if (value > 2147483647 || value < -2147483648) shape.big = true;
    }
  } else if (Array.isArray(value)) {
    const item = (shape.list ??= {});
    for (const child of value) addValue(item, child, depth + 1);
  } else {
    const object = (shape.object ??= { seen: 0, fields: new Map() });
    object.seen++;
    for (const [key, child] of Object.entries(value)) {
      let field = object.fields.get(key);
      if (!field) object.fields.set(key, (field = { shape: {}, seen: 0 }));
      field.seen++;
      addValue(field.shape, child, depth + 1);
    }
  }
  return shape;
}

export const shapeOf = (value: Json) => addValue({}, value);
