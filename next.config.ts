import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// The browser refuses to send anything to another site, so files cannot leave the device by accident.
// "wasm-unsafe-eval" is for text recognition. Only the dev server needs the extra permissions.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self' blob: data:${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// The AI tools send text to a model that the user chose. Only this worker may do that, and it can do nothing else:
// a worker follows the policy it is served with, so the pages keep the strict one above.
const modelWorkerPolicy = "default-src 'none'; connect-src http: https:";

// AI models are fetched by this worker alone, after the user agrees. It may read from huggingface.co and the hosts it redirects to.
// The API client's worker reaches the address the person typed, when they press Send or Connect.
const requestWorkerPolicy = "default-src 'none'; connect-src http: https: ws: wss:";
// The code sandbox's own page: an origin of its own, where the person's programs may be evaluated, with no network but the Python files.
// A sandboxed document has an origin of its own, and Safari then matches 'self' to nothing inside its workers,
// so the address the page was asked for at is named too. No other address is added.
const sandboxPolicy = (site: string) => `sandbox allow-scripts; default-src 'none'; script-src 'self'${site} blob: 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'${site}; worker-src blob:; frame-ancestors 'self'`;
const downloadWorkerPolicy = "default-src 'none'; connect-src https://huggingface.co https://*.huggingface.co https://*.hf.co";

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
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        // The camera, microphone and screen are for the scanner and recorder. Nothing asks for the rest.
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()" },
      ],
    },
    // The names carry no version, so a browser keeps them for a day and then checks.
    { source: "/vendor/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    // Later rules win, so this replaces the policy above for one file.
    { source: "/model-worker.js", headers: [{ key: "Content-Security-Policy", value: modelWorkerPolicy }] },
    {
      source: "/run-sandbox.html",
      headers: [
        { key: "Content-Security-Policy", value: sandboxPolicy("") },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
      ],
    },
    {
      source: "/run-sandbox.html",
      has: [{ type: "header", key: "host", value: "(?<site>[A-Za-z0-9.-]+(?::[0-9]+)?)" }],
      headers: [{ key: "Content-Security-Policy", value: sandboxPolicy(" http://:site") }],
    },
    // The sandbox has an origin of its own, so it needs leave to read these.
    { source: "/vendor/pyodide/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    { source: "/request-worker.js", headers: [{ key: "Content-Security-Policy", value: requestWorkerPolicy }] },
    { source: "/download-worker.js", headers: [{ key: "Content-Security-Policy", value: downloadWorkerPolicy }] },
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
