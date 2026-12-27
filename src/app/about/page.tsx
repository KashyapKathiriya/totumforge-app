import type { Metadata } from "next";
import { AboutPage } from "@/visual/pages/About";

export const metadata: Metadata = {
  title: "About",
  description: "What TotumForge is: free tools that work in your browser, without an account.",
};

export default function Page() {
  return <AboutPage />;
}
