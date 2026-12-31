"use client";
import type { CategoryId, ToolDeclaration } from "@/bridge";
import { categories as everyCategory, toolsIn as everyToolIn } from "./categories";
import { DEFAULT_LIBRARY, library } from "./library";
import { useStore } from "./useStore";

/**
 * The categories and tools a list may show, without those the user hid. A hidden tool is still found by search,
 * and its own page still opens; hiding only tidies the lists you browse.
 */
export function useVisible() {
  const { hidden } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const hiddenTools = new Set(hidden.tools);
  // The last category cannot be hidden; a saved list that hides them all is ignored.
  const hiddenCategories = hidden.categories.length >= everyCategory.length ? [] : hidden.categories;
  const categoryShown = (id: string) => !hiddenCategories.includes(id);
  const toolShown = (tool: ToolDeclaration) => !hiddenTools.has(tool.slug) && categoryShown(tool.category);
  return {
    categories: everyCategory.filter((category) => categoryShown(category.id)),
    /** The tools of a category without the hidden ones. A hidden category opened on purpose still lists its tools. */
    toolsIn: (id: CategoryId) => everyToolIn(id).filter((tool) => !hiddenTools.has(tool.slug)),
    toolShown,
    anyHidden: hidden.categories.length + hidden.tools.length > 0,
  };
}
