import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryPage } from "@/visual/catalogue/CategoryPage";
import { categories } from "@/visual/lib/categories";

type Props = PageProps<"/category/[id]">;
const find = (id: string) => categories.find((category) => category.id === id);

export const generateStaticParams = () => categories.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: find((await params).id)?.name };
}

async function Category({ params }: Pick<Props, "params">) {
  const category = find((await params).id);
  if (!category) notFound();
  return <CategoryPage key={category.id} id={category.id} />;
}

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <Category params={params} />
    </Suspense>
  );
}
