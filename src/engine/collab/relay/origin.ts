/**
 * Where the Windows and Android apps are served from. Every app built with the same toolkit shares this address,
 * so it only filters. The room keys are what protect a document.
 */
export const APP_ORIGIN = "https://tauri.localhost";

/** Only this site's own pages and the apps may connect. */
export function isAllowedOrigin(origin: string | null | undefined, host: string | null | undefined) {
  if (!origin) return false;
  return origin === APP_ORIGIN || (URL.canParse(origin) && new URL(origin).host === host);
}
