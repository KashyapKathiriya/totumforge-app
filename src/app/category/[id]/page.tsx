import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Catalogue } from "@/visual/catalogue/Catalogue";
import { categories, toolsIn } from "@/visual/lib/categories";
import { SITE_URL } from "@/visual/lib/site";
import { breadcrumbs, JsonLd } from "@/visual/lib/structured";

type Props = PageProps<"/category/[id]">;
const find = (id: string) => categories.find((category) => category.id === id);

export const generateStaticParams = () => categories.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = find((await params).id);
  if (!category) return {};
  const count = toolsIn(category.id).length;
  return { title: category.title, description: `${category.line}. ${count} free tools that run in your browser.` };
}

export default async function Page({ params }: Props) {
  const category = find((await params).id);
  if (!category) notFound();
  const list = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: category.title,
    url: `${SITE_URL}/category/${category.id}`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: toolsIn(category.id).map((tool, i) => ({ "@type": "ListItem", position: i + 1, name: tool.name, url: `${SITE_URL}/tools/${tool.slug}` })),
    },
  };
  return (
    <>
      <JsonLd data={[list, breadcrumbs([category.name, `/category/${category.id}`])]} />
      <Catalogue key={category.id} id={category.id} />
    </>
  );
}
