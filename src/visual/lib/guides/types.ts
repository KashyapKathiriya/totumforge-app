/** Shapes of the how-to articles. Each is about one job with one tool, and says only what that tool does. */
export type GuideBlock =
  | { p: string }
  | { steps: string[] }
  | { list: string[] }
  | { code: string; label?: string }
  | { table: { head: string[]; rows: string[][] } }
  | { tip: string }
  | { warning: string }
  /**
   * Input and what the tool really returns for it. A unit test runs every one, so they cannot go stale.
   * `output` is the whole text result, or for a result shown as rows, some of its "label: value" lines.
   */
  | { example: { caption: string; inputs: Record<string, string>; options?: Record<string, string | number | boolean>; output: string } };

export interface GuideSection {
  /** For the address of the section and the contents list. */
  id: string;
  heading: string;
  blocks: GuideBlock[];
}

export interface GuideSummary {
  slug: string;
  title: string;
  /** The tool the guide uses. Its category is the guide's category. */
  tool: string;
  summary: string;
}

/** The article itself, filed under its slug. */
export interface GuideBody {
  /** One or two sentences on when this is the job to do. */
  intro: string;
  sections: GuideSection[];
  related: string[];
}

export type Guide = GuideSummary & GuideBody;
