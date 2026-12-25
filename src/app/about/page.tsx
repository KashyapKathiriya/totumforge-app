import type { Metadata } from "next";
import { AboutPage } from "@/visual/pages/About";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return <AboutPage />;
}
