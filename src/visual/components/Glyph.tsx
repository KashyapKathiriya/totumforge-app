import type { CSSProperties } from "react";
import { getTool, type CategoryId } from "@/bridge";
import { CATEGORY_ICONS, TOOL_ICONS } from "@/visual/lib/icons";

/** The icon of a tool, or of a category: a line drawing in the category's color. */
export function Glyph(props: { tool: string } | { category: CategoryId }) {
  const category = "tool" in props ? getTool(props.tool)!.category : props.category;
  const Icon = ("tool" in props && TOOL_ICONS[props.tool]) || CATEGORY_ICONS[category];
  return <Icon className="glyph" strokeWidth={1.6} style={{ "--hue": `var(--cat-${category})` } as CSSProperties} aria-hidden />;
}
