import type { Metadata } from "next";
import { GuidesPage } from "@/visual/pages/Guides";

export const metadata: Metadata = {
  title: "Guides",
  description: "Short guides to everyday jobs with files, text and code, done on your own device.",
};

export default function Page() {
  return <GuidesPage />;
}
