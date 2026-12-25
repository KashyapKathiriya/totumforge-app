import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TotumForge",
    short_name: "TotumForge",
    description: "Tools for text, images, PDFs and code that run on your own device.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#00705c",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
