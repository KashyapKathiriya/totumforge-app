import { ChevronRight } from "lucide-react";
import Link from "next/link";

/** The breadcrumb, title and one line about a page. */
export const PageHead = ({ title, line }: { title: string; line: string }) => (
  <header className="page-head">
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      <ChevronRight aria-hidden />
      <span aria-current="page">{title}</span>
    </nav>
    <h1>{title}</h1>
    <p className="lead">{line}</p>
  </header>
);
