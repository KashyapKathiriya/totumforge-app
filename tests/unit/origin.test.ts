import { describe, expect, it } from "vitest";
import { isAllowedOrigin } from "@/engine/collab/relay/origin";

describe("who may use the relay", () => {
  it("lets in the site and the apps, and nothing else", () => {
    expect(isAllowedOrigin("https://totumforge-app.vercel.app", "totumforge-app.vercel.app")).toBe(true);
    expect(isAllowedOrigin("https://tauri.localhost", "totumforge-app.vercel.app")).toBe(true);
    for (const origin of [null, "null", "https://example.com", "http://tauri.localhost", "https://tauri.localhost.example.com"])
      expect(isAllowedOrigin(origin, "totumforge-app.vercel.app")).toBe(false);
  });
});
