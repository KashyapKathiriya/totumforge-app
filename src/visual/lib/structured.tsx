import { SITE_URL } from "./site";

/** Structured data: what a page is and where it sits, for search engines. */
export function JsonLd({ data }: { data: object }) {
  // "<" is written as a code, so that no name can close the script early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** The way to a page from the home page, as [name, path] pairs. */
export const breadcrumbs = (...trail: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Home", ""], ...trail].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
});
