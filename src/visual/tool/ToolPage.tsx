"use client";
import { platform } from "@/platform/current";
import { ChevronRight, Download, Eye, EyeOff, Laptop, Pin, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { getTool, type ToolDeclaration } from "@/bridge";
import { ViewTool } from "@/visual/views";
import { ToolList } from "@/visual/catalogue/ToolList";
import { Button } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { GUIDE_LIST } from "@/visual/lib/guides/list";
import { getCategory, jobGroups, toolsIn } from "@/visual/lib/categories";
import { DEFAULT_LIBRARY, hideTool, isPinned, library, pin, unpin } from "@/visual/lib/library";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { useStore } from "@/visual/lib/useStore";
import { toast } from "@/visual/lib/ui";
import { copyText } from "@/visual/lib/output";
import { prepare, useSession } from "@/visual/lib/sessions";
import { canShare, readShare, shareQuery } from "@/visual/lib/shareLink";
import { howTo, questions } from "@/visual/lib/toolGuide";
import { BatchTool } from "./BatchTool";
import { JoinTool } from "./JoinTool";
import { TextTool } from "./TextTool";

const NETWORK = {
  none: { icon: Laptop, label: "Runs on this device", tip: "Your input never leaves this browser" },
  assets: { icon: Download, label: "One download, then local", tip: "Downloads its engine the first time. Your input never leaves this browser" },
  shared: { icon: Laptop, label: "Private until you share", tip: "Saved in this browser. Shared copies are encrypted before they leave it" },
  data: { icon: Download, label: "Sends your input", tip: "This tool sends your input to an address you choose" },
};

function ToolHeader({ tool }: { tool: ToolDeclaration }) {
  const { bench, hidden } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const away = hidden.tools.includes(tool.slug);
  const [session] = useSession(tool.slug);
  const pinned = isPinned(tool.slug, bench);
  const network = NETWORK[tool.network];

  const togglePin = () => {
    if (!pinned) {
      pin(tool.slug);
      return toast(`${tool.name} is on your bench`);
    }
    unpin(tool.slug);
    toast(`${tool.name} removed from your bench`, () => pin(tool.slug, bench.indexOf(tool.slug)));
  };
  const toggleHidden = () => {
    hideTool(tool.slug, !away);
    toast(away ? `${tool.name} is back in the lists` : `${tool.name} hidden from the lists. Search still finds it`, () => hideTool(tool.slug, away));
  };
  const share = () => {
    const query = shareQuery(tool, session.options);
    void copyText(
      `${platform.siteOrigin()}${location.pathname}${query && `#${query}`}`,
      query ? "Link to these settings copied" : "Link to this tool copied",
    );
  };
  return (
    <header>
      <Glyph tool={tool.slug} />
      <h1>{tool.name}</h1>
      <p className="tool-description">{tool.description}</p>
      <span className="privacy" data-tip={network.tip}>
        <network.icon aria-hidden />
        <span>{network.label}</span>
      </span>
      <Button icon={Pin} className={pinned ? "on" : undefined} onClick={togglePin}>
        <span className="label">{pinned ? "Remove from bench" : "Pin to bench"}</span>
      </Button>
      <Button icon={away ? Eye : EyeOff} className="power-only" onClick={toggleHidden}>
        <span className="label">{away ? "Show in lists" : "Hide from lists"}</span>
      </Button>
      {canShare(tool) && (
        <Button icon={Share2} className="power-only" onClick={share}>
          <span className="label">Share settings</span>
        </Button>
      )}
    </header>
  );
}

/** What to do with the tool, common questions and its neighbours. */
function ToolGuide({ tool }: { tool: ToolDeclaration }) {
  const category = getCategory(tool.category);
  const steps = howTo(tool);
  const guides = GUIDE_LIST.filter((guide) => guide.tool === tool.slug);
  const near = jobGroups[tool.category]?.find((group) => group.tools.includes(tool.slug))?.tools;
  // Beside "PNG to JPG" go the other conversions from PNG, then the others that end in JPG.
  const [source, target] = tool.slug.split("-to-");
  const closeness = (other: ToolDeclaration) =>
    target && other.slug.startsWith(`${source}-to-`)
      ? 3
      : target && other.slug.endsWith(`-to-${target}`)
        ? 2
        : Number(near?.includes(other.slug) ?? 0);
  const related = toolsIn(tool.category)
    .filter((other) => other.slug !== tool.slug)
    .sort((a, b) => closeness(b) - closeness(a))
    .slice(0, 5);
  return (
    <div className="tool-guide">
      <div>
        {guides.length > 0 && (
          <section aria-labelledby="guide-title">
            <h2 id="guide-title">{guides.length > 1 ? "Guides" : "Guide"}</h2>
            <ul>
              {guides.map((guide) => (
                <li key={guide.slug}>
                  <Link href={`/guides/${guide.slug}`} className="guide-link">
                    {guide.title}
                  </Link>
                  <p className="caption">{guide.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {steps.length > 0 && (
          <section aria-labelledby="how-title">
            <h2 id="how-title">How to use it</h2>
            <ol>
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        )}
        <section aria-labelledby="questions-title">
          <h2 id="questions-title">Questions</h2>
          {questions(tool).map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </div>
      {related.length > 0 && (
        <section aria-labelledby="related-title">
          <header>
            <h2 id="related-title">Related tools</h2>
            <Link href={`/category/${category.id}`}>More in {category.name}</Link>
          </header>
          <ToolList tools={related} />
        </section>
      )}
    </div>
  );
}

export interface ToolBodyProps {
  tool: ToolDeclaration;
  /** True in the panel on the home page, which has less room and takes pastes and drops itself. */
  onBench?: boolean;
}
/** The declaration decides which layout a tool gets. */
export function ToolBody(props: ToolBodyProps) {
  if (props.tool.layout === "view") return <ViewTool {...props} />;
  const input = props.tool.inputs[0];
  const Body = input?.kind !== "files" ? TextTool : input.run === "each" ? BatchTool : JoinTool;
  return <Body {...props} />;
}

/** One frame for every tool. */
export function ToolPage({ slug }: { slug: string }) {
  useEarlyInput();
  const tool = getTool(slug)!;
  const category = getCategory(tool.category);
  // A link can carry settings, such as the indent to use.
  useEffect(() => {
    const options = readShare(tool, window.location.hash.slice(1));
    if (options) prepare(tool.slug, { options });
  }, [tool]);
  return (
    <section className="tool" aria-label={tool.name}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight aria-hidden />
        <Link href={`/category/${category.id}`}>{category.name}</Link>
        <ChevronRight aria-hidden />
        <span aria-current="page">{tool.name}</span>
      </nav>
      <ToolHeader tool={tool} />
      {/* A tool with a screen of its own draws its own place for files, so the limit is said above it. */}
      {tool.layout === "view" && tool.limits && <p className="caption tool-limits">{tool.limits}.</p>}
      <div className="tool-panel">
        <ToolBody tool={tool} />
      </div>
      <ToolGuide tool={tool} />
    </section>
  );
}
