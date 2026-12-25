import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GUIDES } from "@/visual/lib/guides";
import { GuidePage } from "@/visual/pages/Guides";

type Props = PageProps<"/guides/[slug]">;
const find = (slug: string) => GUIDES.find((guide) => guide.slug === slug);

export const generateStaticParams = () => GUIDES.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = find((await params).slug);
  return guide ? { title: guide.title, description: guide.summary } : {};
}

async function Guide({ params }: Pick<Props, "params">) {
  const guide = find((await params).slug);
  if (!guide) notFound();
  return <GuidePage key={guide.slug} guide={guide} />;
}

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <Guide params={params} />
    </Suspense>
  );
}
