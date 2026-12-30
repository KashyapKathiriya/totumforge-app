import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EDITORS } from "@/visual/workspace/apps";
import { EditorFrame } from "@/visual/workspace/EditorFrame";

type Props = PageProps<"/edit/[kind]">;

export const generateStaticParams = () => EDITORS.map((kind) => ({ kind }));
export const metadata: Metadata = { title: "Editor", robots: { index: false, follow: false } };

export default async function Page({ params }: Props) {
  const { kind } = await params;
  if (!EDITORS.includes(kind)) notFound();
  return <EditorFrame key={kind} kind={kind} />;
}
