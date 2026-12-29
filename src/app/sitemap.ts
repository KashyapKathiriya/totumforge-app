import type { MetadataRoute } from "next";
import { tools } from "@/bridge";
import { categories } from "@/visual/lib/categories";
import { isListed } from "@/visual/lib/indexed";
import { GUIDES } from "@/visual/lib/guides";
import { SITE_URL } from "@/visual/lib/site";

/** The pages worth finding from a search. History, settings and the like hold only what one person saved. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "",
    "/tools",
    ...categories.map(({ id }) => `/category/${id}`),
    ...tools.filter(isListed).map(({ slug }) => `/tools/${slug}`),
    "/guides",
    ...GUIDES.map(({ slug }) => `/guides/${slug}`),
    "/about",
    "/privacy",
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
