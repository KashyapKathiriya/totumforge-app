import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// The one other address a page may send to, and only in a build that counts visits. See VISITS in src/visual/lib/site.ts.
const { NEXT_PUBLIC_WAKELINE_URL: collector, NEXT_PUBLIC_WAKELINE_SITE: counted } = process.env;
const visits = collector && counted ? ` ${new URL(collector).origin}` : "";

// The browser refuses to send anything to another site, so files cannot leave the device by accident.
// "wasm-unsafe-eval" is for text recognition. Only the dev server needs the extra permissions.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self' blob: data:${visits}${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// The AI tools send text to a model that the user chose. Only this worker may do that, and it can do nothing else:
// a worker follows the policy it is served with, so the pages keep the strict one above.
const modelWorkerPolicy = "default-src 'none'; connect-src http: https:";

const nextConfig: NextConfig = {
  // Names each build, so that the service worker knows a new one and drops the old caches.
  env: { NEXT_PUBLIC_BUILD: Date.now().toString(36) },
  cacheComponents: true,
  partialPrefetching: true,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ],
    },
    // Later rules win, so this replaces the policy above for one file.
    { source: "/model-worker.js", headers: [{ key: "Content-Security-Policy", value: modelWorkerPolicy }] },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
