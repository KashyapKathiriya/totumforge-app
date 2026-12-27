import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tools } from "@/bridge";
import { Catalogue } from "@/visual/catalogue/Catalogue";
import { categories } from "@/visual/lib/categories";

type Props = PageProps<"/category/[id]">;
const find = (id: string) => categories.find((category) => category.id === id);

export const generateStaticParams = () => categories.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = find((await params).id);
  if (!category) return {};
  const count = tools.filter((tool) => tool.category === category.id).length;
  return { title: category.name, description: `${category.line}. ${count} free tools that run in your browser.` };
}

export default async function Page({ params }: Props) {
  const category = find((await params).id);
  if (!category) notFound();
  return <Catalogue key={category.id} id={category.id} />;
}
