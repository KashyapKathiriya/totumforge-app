import { CODE_GUIDES } from "./code";
import { DOCUMENT_GUIDES } from "./documents";
import { PICTURE_GUIDES } from "./pictures";
import type { Guide, GuideBlock } from "./types";
import { WORK_GUIDES } from "./work";

export type { Guide, GuideBlock, GuideSection } from "./types";

export const GUIDES: Guide[] = [...CODE_GUIDES, ...DOCUMENT_GUIDES, ...PICTURE_GUIDES, ...WORK_GUIDES];

const words = (block: GuideBlock): string =>
  "p" in block
    ? block.p
    : "tip" in block
      ? block.tip
      : "warning" in block
        ? block.warning
        : "steps" in block
          ? block.steps.join(" ")
          : "list" in block
            ? block.list.join(" ")
            : "table" in block
              ? block.table.rows.flat().join(" ")
              : "code" in block
                ? block.code
                : block.example.output;

/** At 200 words a minute, rounded up. */
export const readingTime = (guide: Guide) =>
  Math.ceil([guide.intro, ...guide.sections.flatMap((section) => [section.heading, ...section.blocks.map(words)])].join(" ").split(/\s+/).length / 200);
