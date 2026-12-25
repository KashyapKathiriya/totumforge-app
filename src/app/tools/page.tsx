import type { Metadata } from "next";
import { Catalogue } from "@/visual/catalogue/Catalogue";

export const metadata: Metadata = { title: "All categories" };

export default function Page() {
  return <Catalogue />;
}
