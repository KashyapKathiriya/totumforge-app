import type { Metadata } from "next";
import { PrivacyPage } from "@/visual/pages/Privacy";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What stays on your device when you use TotumForge, and the few things that use the network.",
};

export default function Page() {
  return <PrivacyPage />;
}
