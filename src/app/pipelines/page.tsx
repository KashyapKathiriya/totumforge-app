import type { Metadata } from "next";
import { PipelinesPage } from "@/visual/pipelines/PipelinesPage";

export const metadata: Metadata = { title: "Pipelines" };

export default function Page() {
  return <PipelinesPage />;
}
