import type { Metadata } from "next";
import { HistoryPage } from "@/visual/history/HistoryPage";

export const metadata: Metadata = {
  title: "History",
  description: "What you ran on this device, by day.",
  // Holds only what one person saved on their own device.
  robots: { index: false, follow: true },
};

export default function Page() {
  return <HistoryPage />;
}
