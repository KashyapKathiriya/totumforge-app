import type { Metadata } from "next";
import { FilesPage } from "@/visual/workspace/FilesPage";

export const metadata: Metadata = {
  title: "Files",
  description: "Your documents, spreadsheets, slides, diagrams and plans, kept in this browser.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <FilesPage />;
}
