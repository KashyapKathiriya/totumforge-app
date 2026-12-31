import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const engineOnly = (extra = []) => ({
  "no-restricted-imports": [
    "error",
    {
      patterns: [
        { group: ["@/bridge*", "@/visual/*", "@/app/*", "**/visual/**", "**/bridge/**"], message: "The engine must not know about the site." },
        { group: ["react", "react-dom", "react/*", "next", "next/*", "lucide-react"], message: "The engine has no user interface." },
        ...extra,
      ],
    },
  ],
});

// The engine does the work, the visual layer shows it, and the bridge is the only link between them.
const boundaries = [
  {
    files: ["src/engine/**/*.ts"],
    rules: {
      ...engineOnly(),
      "no-restricted-globals": [
        "error",
        ...["window", "document", "localStorage", "sessionStorage"].map((name) => ({
          name,
          message: "The engine runs in a worker, where this does not exist.",
        })),
      ],
    },
  },
  {
    files: ["src/engine/tools/**/*.ts"],
    rules: engineOnly([
      { regex: "^(\\.\\./(?!\\.\\./(core|convert)/)|@/engine/tools/)", message: "Tools must not depend on each other. Put shared code in src/engine/core." },
    ]),
  },
  {
    files: ["src/visual/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            // The collaboration engine has its own door, so that only the screens that share load it.
            { group: ["@/engine*", "@/engine/**", "**/engine/**", "@/bridge/*", "!@/bridge/collab", "!@/bridge/mindmap", "!@/bridge/flowchart", "!@/bridge/sheet", "!@/bridge/slides", "!@/bridge/plan", "!@/bridge/latex", "!@/bridge/api", "!@/bridge/database", "!@/bridge/forms", "!@/bridge/vault", "!@/bridge/habits", "!@/bridge/notes", "!@/bridge/code", "!@/bridge/backup", "!@/bridge/books", "!@/bridge/org", "!@/bridge/collab-server", "!@/bridge/workspace", "!@/bridge/workspace-kinds"], message: "Use @/bridge to reach the engine." },
          ],
        },
      ],
    },
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...boundaries,
  // Only the apps' side of the platform port may know about them.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/platform/**"],
    rules: { "@typescript-eslint/no-restricted-imports": ["error", { patterns: [{ group: ["@tauri-apps/*", "@/platform/native"], message: "Ask @/platform/current instead." }] }] },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Copied from node_modules.
    "public/vendor/**",
    // Vendored agent skills, not app code.
    ".claude/**",
    // Built by the Tauri toolkit.
    "native/src-tauri/target/**",
    "native/src-tauri/gen/**",
  ]),
]);

export default eslintConfig;
