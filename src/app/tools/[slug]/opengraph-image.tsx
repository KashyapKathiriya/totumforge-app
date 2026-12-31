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
          <svg width="76" height="76" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="14" fill="#ffffff" />
            <g transform="translate(5.12 5.12) scale(0.84)">
              <path d="M25 6h24v13H25z" fill="#f2541b" />
              <path d="M25 6h24L25 19z" fill="#ffb020" />
              <path d="M2 24h18v-1h42v9c-9 1-15 5-16 13H26c-1-7-4-9-9-10C10 33 5 30 2 24z" fill="#1650ea" />
              <path d="M26 45h20l9 7v8H17v-8z" fill="#04a47e" />
              <path d="M26 45h20L17 60v-8z" fill="#bfec45" />
            </g>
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
