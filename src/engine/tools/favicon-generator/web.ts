/** The two text files that go with the icons. */
export function manifest(name: string, color: string, background: string): string {
  const icon = (file: string, size: number, purpose?: string) => ({
    src: file,
    sizes: `${size}x${size}`,
    type: "image/png",
    ...(purpose ? { purpose } : {}),
  });
  return `${JSON.stringify(
    {
      name,
      short_name: name,
      icons: [icon("icon-192.png", 192), icon("icon-512.png", 512), icon("icon-maskable-512.png", 512, "maskable")],
      theme_color: color,
      background_color: background,
      display: "standalone",
    },
    null,
    2,
  )}\n`;
}

export const htmlTags = (color: string) =>
  [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="theme-color" content="${color}">`,
    "",
  ].join("\n");
