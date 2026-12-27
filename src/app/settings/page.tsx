import type { Metadata } from "next";
import { SettingsPage } from "@/visual/settings/SettingsPage";

export const metadata: Metadata = {
  title: "Settings",
  description: "Change the look and keyboard shortcuts, and export or erase what is saved.",
};

export default function Page() {
  return <SettingsPage />;
}
