import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTool, tools } from "@/bridge";
import { categories } from "@/visual/lib/categories";
import { SITE_URL } from "@/visual/lib/site";
import { ToolPage } from "@/visual/tool/ToolPage";

type Props = PageProps<"/tools/[slug]">;

export const generateStaticParams = () => tools.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = getTool((await params).slug);
  if (!tool) return {};
  // Tools that fetch data say so on the page, so the promise is left off them.
  const promise = tool.network === "data" ? "A free tool from TotumForge." : "Free, and it runs in your browser.";
  return { title: tool.name, description: `${tool.description.replace(/\.$/, "")}. ${promise}` };
}

/** Tells a search engine what the page is and where it sits. */
function facts(slug: string) {
  const tool = getTool(slug)!;
  const category = categories.find(({ id }) => id === tool.category)!;
  const trail = [
    ["Home", SITE_URL],
    [category.name, `${SITE_URL}/category/${category.id}`],
    [tool.name, `${SITE_URL}/tools/${slug}`],
  ];
  const data = [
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
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: trail.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
    },
  ];
  // "<" is written as a code, so that no name can close the script early.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!getTool(slug)) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: facts(slug) }} />
      {/* The key gives each tool its own state when moving straight from one to another. */}
      <ToolPage key={slug} slug={slug} />
    </>
  );
}
