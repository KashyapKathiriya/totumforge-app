import type { ReactNode } from "react";
import { Silk } from "@/visual/components/Silk";

/** The title of a list page. The second sentence continues the first in a quieter color. */
export const PageHead = ({ title, line, icon }: { title: string; line: string; icon?: ReactNode }) => (
  <header className="page-head">
    <Silk kind="waves" startAt={12} />
    {icon}
    <h1>
      {title} <span>{line}</span>
    </h1>
  </header>
);
