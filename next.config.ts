import type { NextConfig } from "next";
import policies from "./security/policies.json";

const isDev = process.env.NODE_ENV === "development";
// The Windows and Android apps bundle a static export of the same source. See docs/native-apps-plan.md.
const native = process.env.TOTUM_TARGET === "native";

// The policies are in one file, which the native apps read too.
// The browser refuses to send anything to another site, so files cannot leave the device by accident.
// "wasm-unsafe-eval" is for text recognition. Only the dev server needs the extra permissions.
const contentSecurityPolicy = policies.page
  .map((rule) => {
    if (isDev && rule.startsWith("script-src ")) return `${rule} 'unsafe-eval'`;
    if (isDev && rule.startsWith("connect-src ")) return `${rule} ws:`;
    return rule;
  })
  .join("; ");

// The AI tools send text to a model that the user chose. Only this worker may do that, and it can do nothing else:
// a worker follows the policy it is served with, so the pages keep the strict one above.
const modelWorkerPolicy = policies.modelWorker.join("; ");

// AI models are fetched by this worker alone, after the user agrees. It may read from huggingface.co and the hosts it redirects to.
const downloadWorkerPolicy = policies.downloadWorker.join("; ");

// The API client's worker reaches the address the person typed, when they press Send or Connect.
const requestWorkerPolicy = policies.requestWorker.join("; ");

// The code sandbox's own page: an origin of its own, where the person's programs may be evaluated, with no network but the Python files.
// A sandboxed document has an origin of its own, and Safari then matches 'self' to nothing inside its workers,
// so the address the page was asked for at is named too. No other address is added.
const sandboxPolicy = (site: string) => policies.sandbox.join("; ").replaceAll("{site}", site);

const nextConfig: NextConfig = {
  // Names each build, so that the service worker knows a new one and drops the old caches.
  env: { NEXT_PUBLIC_BUILD: Date.now().toString(36) },
  // Files named *.web.ts(x) need a server, so the native export leaves them out.
  pageExtensions: native ? ["tsx", "ts"] : ["web.tsx", "web.ts", "tsx", "ts"],
  // Next.js supports neither of these two with a static export, and an export has no server to send headers.
  ...(native
    ? { output: "export" as const }
    : {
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
      }),
  turbopack: {
    // The apps get their own way to save files and reach the site. See src/platform.
    ...(native && { resolveAlias: { "@/platform/current": "./src/platform/native.ts" } }),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
