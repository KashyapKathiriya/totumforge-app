import type { Platform } from "./contract";

export const platform: Platform = {
  kind: "web",
  saveFile: async ({ blob, name }) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    return "saved";
  },
  relayOrigin: () => location.origin,
  siteOrigin: () => location.origin,
};
