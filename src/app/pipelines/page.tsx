import type { Metadata } from "next";
import { PipelinesPage } from "@/visual/pipelines/PipelinesPage";

export const metadata: Metadata = {
  title: "Pipelines",
  description: "Chain text tools so the output of one step feeds the next, on your own device.",
};

export default function Page() {
  return <PipelinesPage />;
}
