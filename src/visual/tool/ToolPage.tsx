"use client";
import { Download, Laptop, Pin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getTool, type ToolDeclaration } from "@/bridge";
import { ViewTool } from "@/visual/views";
import { Button, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { Silk } from "@/visual/components/Silk";
import { getCategory, toolsIn } from "@/visual/lib/categories";
import { DEFAULT_LIBRARY, isPinned, library, pin, unpin } from "@/visual/lib/library";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { useStore } from "@/visual/lib/useStore";
import { palette, toast } from "@/visual/lib/ui";
import { BatchTool } from "./BatchTool";
import { JoinTool } from "./JoinTool";
import { TextTool } from "./TextTool";

const NETWORK = {
  none: { icon: Laptop, label: "Runs on this device", tip: "Your input never leaves this browser" },
  assets: { icon: Download, label: "One download, then local", tip: "Downloads its engine the first time. Your input never leaves this browser" },
  data: { icon: Download, label: "Sends your input", tip: "This tool sends your input to an address you choose" },
};

function ToolHeader({ tool }: { tool: ToolDeclaration }) {
  const router = useRouter();
  const { bench } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const pinned = isPinned(tool.slug, bench);
  const category = getCategory(tool.category);
  const related = toolsIn(tool.category).filter((other) => other.slug !== tool.slug);
  const network = NETWORK[tool.network];

  const togglePin = () => {
    if (!pinned) {
      pin(tool.slug);
      return toast(`${tool.name} is on your bench`);
    }
    unpin(tool.slug);
    toast(`${tool.name} removed from your bench`, () => pin(tool.slug, bench.indexOf(tool.slug)));
  };
  return (
    <header>
      <Silk kind="waves" startAt={40} still />
      <Glyph tool={tool.slug} />
      <h1>{tool.name}</h1>
      <p className="tool-description clip">{tool.description}</p>
      <Link className="button ghost hide-s" href={`/category/${category.id}`}>
        {category.name}
      </Link>
      <span className="privacy" data-tip={network.tip}>
        <network.icon aria-hidden />
        <span>{network.label}</span>
      </span>
      {related.length > 0 && (
        <Button
          variant="ghost"
          onClick={() => palette.set({ title: `More in ${category.name}`, from: related, pick: (other) => router.push(`/tools/${other.slug}`) })}
        >
          Related
        </Button>
      )}
      <IconButton
        icon={Pin}
        label={pinned ? "Remove from bench" : "Pin to bench"}
        aria-pressed={pinned}
        className={pinned ? "on" : undefined}
        onClick={togglePin}
      />
    </header>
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
  return (
    <section className="tool" aria-label={tool.name}>
      <ToolHeader tool={tool} />
      <div className="tool-panel">
        <ToolBody tool={tool} />
      </div>
    </section>
  );
}
