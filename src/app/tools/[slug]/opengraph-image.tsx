import { ImageResponse } from "next/og";
import { getTool, tools } from "@/bridge";
import { getCategory } from "@/visual/lib/categories";

export const alt = "A TotumForge tool";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const generateStaticParams = () => tools.map(({ slug }) => ({ slug }));

/** The picture shown when a link to a tool is shared. Drawn once for each tool, when the site is built. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const tool = getTool((await params).slug)!;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 88, background: "#0e0f12", color: "#f4f5f7" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, fontSize: 40 }}>
          <svg width="76" height="76" viewBox="-4 -6 40 40">
            <rect x="-4" y="-6" width="40" height="40" rx="8" fill="#ffffff" />
            <path d="M2 3h28l-6 8H8z" fill="#1650ea" />
            <path d="M12 11h8v14l-8-5z" fill="#04a47e" />
            <path d="M12 11h8l-8 9z" fill="#bfec45" />
          </svg>
          TotumForge
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 32, color: "#bfec45" }}>{getCategory(tool.category).name}</div>
          <div style={{ fontSize: 88, lineHeight: 1.1, letterSpacing: -3, marginTop: 14 }}>{tool.name}</div>
          <div style={{ fontSize: 34, lineHeight: 1.4, color: "#b4b8c2", marginTop: 26 }}>{tool.description}</div>
        </div>
        <div style={{ fontSize: 28, color: "#8d93a0" }}>totumforge-app.vercel.app</div>
      </div>
    ),
    size,
  );
}
