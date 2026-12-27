import type { Metadata } from "next";
import { tools } from "@/bridge";
import { Home } from "@/visual/home/Home";
import { SITE_URL } from "@/visual/lib/site";
import { JsonLd } from "@/visual/lib/structured";

const description = `${tools.length} free tools for text, images, PDFs and code. No account needed, and your files stay on your device by default.`;

export const metadata: Metadata = { title: { absolute: "TotumForge: free tools for text, images, PDFs and code" }, description };

const site = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "TotumForge" },
    {
      "@type": "WebApplication",
      name: "TotumForge",
      url: SITE_URL,
      description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
  ],
};

export default function Page() {
  return (
    <>
      <JsonLd data={site} />
      <Home />
    </>
  );
}
