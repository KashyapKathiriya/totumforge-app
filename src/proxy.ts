import { NextResponse, type NextRequest } from "next/server";
import { getTool } from "@/bridge";
import { categories } from "@/visual/lib/categories";
import { GUIDE_LIST } from "@/visual/lib/guides/list";

/**
 * A page that does not exist must answer 404. The route itself cannot, because the page is already on its way
 * when it finds out, so unknown names are turned away here.
 */
const KNOWN: Record<string, (name: string) => boolean> = {
  tools: (name) => Boolean(getTool(name)),
  category: (name) => categories.some((category) => category.id === name),
  guides: (name) => GUIDE_LIST.some((guide) => guide.slug === name),
};

export function proxy(request: NextRequest) {
  const [, section, name] = request.nextUrl.pathname.split("/");
  if (KNOWN[section](name)) return NextResponse.next();
  const url = request.nextUrl.clone();
  // An address typed with capitals goes to the page it means.
  if (KNOWN[section](name.toLowerCase())) {
    url.pathname = `/${section}/${name.toLowerCase()}`;
    return NextResponse.redirect(url, 308);
  }
  url.pathname = "/_missing";
  return NextResponse.rewrite(url, { status: 404 });
}

export const config = { matcher: ["/tools/:name", "/category/:name", "/guides/:name"] };
