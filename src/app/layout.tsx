import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { EARLY_INPUT_SCRIPT } from "@/visual/lib/earlyInputScript";
import { BOOT_SCRIPT, describeLook, DEFAULT_PREFS } from "@/visual/lib/prefs";
import { SITE_URL } from "@/visual/lib/site";
import { PageViews } from "@/visual/shell/Analytics";
import { BackupWatcher } from "@/visual/shell/BackupWatcher";
import { AppShell } from "@/visual/shell/AppShell";
import "./globals.css";

// Served by the app itself, so no other site sees a visit. Only the default font loads up front.
const hanken = localFont({ src: "../visual/fonts/hanken-grotesk-latin-wght-normal.woff2", variable: "--font-hanken", weight: "100 900" });
const geist = localFont({ src: "../visual/fonts/geist-latin-wght-normal.woff2", variable: "--font-geist", weight: "100 900", preload: false });
const manrope = localFont({ src: "../visual/fonts/manrope-latin-wght-normal.woff2", variable: "--font-manrope", weight: "200 800", preload: false });
const roboto = localFont({ src: "../visual/fonts/roboto-latin-wght-normal.woff2", variable: "--font-roboto", weight: "100 900", preload: false });
const instrument = localFont({ src: "../visual/fonts/instrument-sans-latin-wght-normal.woff2", variable: "--font-instrument", weight: "400 700", preload: false });
const rubik = localFont({ src: "../visual/fonts/rubik-latin-wght-normal.woff2", variable: "--font-rubik", weight: "300 900", preload: false });
const space = localFont({ src: "../visual/fonts/space-grotesk-latin-wght-normal.woff2", variable: "--font-space", weight: "300 700", preload: false });
const firaCode = localFont({
  src: "../visual/fonts/fira-code-latin-wght-normal.woff2",
  variable: "--font-fira-code",
  weight: "300 700",
  preload: false,
});
const fonts = [hanken, geist, manrope, roboto, instrument, space, rubik, firaCode].map((font) => font.variable).join(" ");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Each page names its own address, without the settings or query a shared link may carry.
  alternates: { canonical: "./" },
  title: { default: "TotumForge", template: "%s · TotumForge" },
  description: "Tools for text, images, PDFs and code that run on your own device.",
  // The picture is app/opengraph-image.png.
  openGraph: { type: "website", siteName: "TotumForge" },
  twitter: { card: "summary_large_image" },
  // Proves to Google Search Console that we own the site. Removing it loses that access.
  verification: { google: "kgouuhYNoiE7f4sNjS0l0kG_d8wBVFiKOzRoFZZvJ1o" },
};
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f12" },
  ],
};

const dataAttributes = Object.fromEntries(Object.entries(describeLook(DEFAULT_PREFS).data).map(([name, value]) => [`data-${name}`, value]));

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script changes these attributes before the page is drawn, so they can differ from the server's.
    <html lang="en" className={fonts} data-scroll-behavior="smooth" {...dataAttributes} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${BOOT_SCRIPT};${EARLY_INPUT_SCRIPT}` }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
        <BackupWatcher />
        {/* The counting script only exists on Vercel, so other builds leave it out. */}
        {process.env.VERCEL && <PageViews />}
      </body>
    </html>
  );
}
