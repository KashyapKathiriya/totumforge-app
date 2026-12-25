import type { Metadata } from "next";
import { PrivacyPage } from "@/visual/pages/Privacy";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return <PrivacyPage />;
}
