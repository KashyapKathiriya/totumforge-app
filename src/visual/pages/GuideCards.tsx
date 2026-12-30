import Link from "next/link";
import { Glyph } from "@/visual/components/Glyph";
import type { GuideSummary } from "@/visual/lib/guides/types";

export const GuideCards = ({ guides }: { guides: GuideSummary[] }) => (
  <ul className="guide-cards">
    {guides.map((guide) => (
      <li key={guide.slug}>
        <Link href={`/guides/${guide.slug}`}>
          <Glyph tool={guide.tool} />
          <span className="tool-text">
            <h3>{guide.title}</h3>
            <span className="tool-description">{guide.summary}</span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);
