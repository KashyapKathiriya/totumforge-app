/** What the interface asks of the device it runs on. The website and the apps each provide one. */
export interface Platform {
  readonly kind: "web" | "windows" | "android";
  /** Gives the person a file to keep. "cancelled" means they closed the save window. */
  saveFile(file: { name: string; blob: Blob }): Promise<"saved" | "cancelled">;
  /** The site that runs the sharing relay, without a trailing slash. */
  relayOrigin(): string;
  /** The address that links given to other people start with. */
  siteOrigin(): string;
}
