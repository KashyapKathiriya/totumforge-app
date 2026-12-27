import type { Metadata } from "next";
import { Catalogue } from "@/visual/catalogue/Catalogue";

export const metadata: Metadata = {
  title: "All tools",
  description: "Every TotumForge tool by category: text, data, PDF, images, code, security and more, all on your own device.",
};

export default function Page() {
  return <Catalogue />;
}
