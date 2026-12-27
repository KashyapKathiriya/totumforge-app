"use client";
import { ErrorPage } from "@/visual/pages/ErrorPage";
import "./globals.css";

/** Stands in for the whole page when the layout itself fails. */
export default function GlobalError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · TotumForge</title>
        <main>
          <ErrorPage error={error} retry={retry} />
        </main>
      </body>
    </html>
  );
}
