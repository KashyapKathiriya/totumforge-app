import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTool, tools } from "@/bridge";
import { ToolSkeleton } from "@/visual/tool/Skeleton";
import { ToolPage } from "@/visual/tool/ToolPage";

type Props = PageProps<"/tools/[slug]">;

export const generateStaticParams = () => tools.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = getTool((await params).slug);
  return tool ? { title: tool.name, description: tool.description } : {};
}

async function Tool({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  if (!getTool(slug)) notFound();
  // The key gives each tool its own state when moving straight from one to another.
  return <ToolPage key={slug} slug={slug} />;
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<ToolSkeleton />}>
      <Tool params={params} />
    </Suspense>
  );
}
