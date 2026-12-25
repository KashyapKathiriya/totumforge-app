import type { Metadata } from "next";
import { CustomToolsPage } from "@/visual/custom/CustomToolsPage";

export const metadata: Metadata = { title: "Custom tools" };

export default function Page() {
  return <CustomToolsPage />;
}
