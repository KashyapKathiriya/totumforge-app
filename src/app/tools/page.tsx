import type { Metadata } from "next";
import { AllTools } from "@/visual/catalogue/AllTools";

export const metadata: Metadata = { title: "All categories" };

export default function Page() {
  return <AllTools />;
}
