"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ToolDeclaration } from "@/bridge";
import { SpecimenView } from "@/visual/components/SpecimenView";
import { useSeen } from "@/visual/lib/useSeen";
import { useSpecimen } from "@/visual/lib/useSpecimen";

interface Props {
  href: string;
  icon: ReactNode;
  name: string;
  line: string;
  /** Its own result is the picture. */
  tool: ToolDeclaration;
}
export function ShowcaseCard({ href, icon, name, line, tool }: Props) {
  const [stage, seen] = useSeen<HTMLDivElement>();
  const specimen = useSpecimen(tool, seen);
  return (
    <Link href={href} className="specimen">
      <span className="specimen-text">
        {icon}
        <span>
          <b>{name}</b>
          <span>{line}</span>
        </span>
      </span>
      <div className="showcase" aria-hidden ref={stage}>
        <SpecimenView tool={tool} specimen={specimen} />
      </div>
    </Link>
  );
}
