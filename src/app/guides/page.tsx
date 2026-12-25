import type { Metadata } from "next";
import { GuidesPage } from "@/visual/pages/Guides";

export const metadata: Metadata = { title: "Guides" };

export default function Page() {
  return <GuidesPage />;
}
