import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GUIDES } from "@/visual/lib/guides";
import { SITE_URL } from "@/visual/lib/site";
import { breadcrumbs, JsonLd } from "@/visual/lib/structured";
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
  const url = `${SITE_URL}/guides/${guide.slug}`;
  const article = { "@context": "https://schema.org", "@type": "TechArticle", headline: guide.title, description: guide.summary, url, mainEntityOfPage: url };
  return (
    <>
      <JsonLd data={[article, breadcrumbs(["Guides", "/guides"], [guide.title, `/guides/${guide.slug}`])]} />
      <GuidePage key={guide.slug} guide={guide} />
    </>
  );
}

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <Guide params={params} />
    </Suspense>
  );
}
