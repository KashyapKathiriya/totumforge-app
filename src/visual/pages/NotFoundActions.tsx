"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { getTool, tools } from "@/bridge";
import { ToolList } from "@/visual/catalogue/ToolList";
import { Button } from "@/visual/components/controls";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { palette } from "@/visual/lib/ui";

const SUGGESTED = ["json-formatter", "word-counter", "pdf-merge", "image-converter", "color-converter", "password-generator"];

export function NotFoundActions() {
  useEarlyInput();
  return (
    <>
      <div className="row">
        <Button icon={Search} onClick={() => palette.set(true)}>
          Search {tools.length} tools
        </Button>
        <Link className="button primary" href="/tools">
          See all tools
        </Link>
      </div>
      <ToolList tools={SUGGESTED.flatMap((slug) => getTool(slug) ?? [])} />
    </>
  );
}
