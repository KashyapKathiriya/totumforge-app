import type { Metadata } from "next";
import { SettingsPage } from "@/visual/settings/SettingsPage";

export const metadata: Metadata = {
  title: "Settings",
  description: "Change the look and keyboard shortcuts, and export or erase what is saved.",
  // Holds only what one person saved on their own device.
  robots: { index: false, follow: true },
};

export default function Page() {
  return <SettingsPage />;
}
