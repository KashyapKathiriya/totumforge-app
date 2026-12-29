import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTool, tools } from "@/bridge";
import { isListed } from "@/visual/lib/indexed";
import { categories } from "@/visual/lib/categories";
import { SITE_URL } from "@/visual/lib/site";
import { breadcrumbs, JsonLd } from "@/visual/lib/structured";
import { ToolPage } from "@/visual/tool/ToolPage";

type Props = PageProps<"/tools/[slug]">;

export const generateStaticParams = () => tools.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = getTool((await params).slug);
  if (!tool) return {};
  // Tools that fetch data say so on the page, so the promise is left off them.
  const promise = tool.network === "data" ? "A free tool from TotumForge." : "Free, and it runs in your browser.";
  return {
    title: tool.name,
    description: `${tool.description.replace(/\.$/, "")}. ${promise}`,
    robots: isListed(tool) ? undefined : { index: false, follow: true },
  };
}

/** Tells a search engine what the page is and where it sits. */
function facts(slug: string) {
  const tool = getTool(slug)!;
  const category = categories.find(({ id }) => id === tool.category)!;
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: tool.name,
      description: tool.description,
      url: `${SITE_URL}/tools/${slug}`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    },
    breadcrumbs([category.name, `/category/${category.id}`], [tool.name, `/tools/${slug}`]),
  ];
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!getTool(slug)) notFound();
  return (
    <>
      <JsonLd data={facts(slug)} />
      {/* The key gives each tool its own state when moving straight from one to another. */}
      <ToolPage key={slug} slug={slug} />
    </>
  );
}
