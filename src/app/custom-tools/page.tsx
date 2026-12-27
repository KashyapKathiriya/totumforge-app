import type { Metadata } from "next";
import { CustomToolsPage } from "@/visual/custom/CustomToolsPage";

export const metadata: Metadata = {
  title: "Custom tools",
  description: "Write a small JavaScript function and use it like any other tool, in a sandbox.",
};

export default function Page() {
  return <CustomToolsPage />;
}
