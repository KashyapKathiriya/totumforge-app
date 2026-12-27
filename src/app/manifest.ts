import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TotumForge",
    short_name: "TotumForge",
    description: "Tools for text, images, PDFs and code that run on your own device.",
    id: "/",
    start_url: "/",
    scope: "/",
    categories: ["utilities", "productivity"],
    shortcuts: [
      { name: "All tools", url: "/tools" },
      { name: "Pipelines", url: "/pipelines" },
    ],
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#00705c",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
