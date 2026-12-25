const file = (name: string, text: string) => ({ name, blob: new Blob([text], { type: "text/plain" }), type: "text/plain" });

export const sampleFiles = async () => [
  file("cut-list.csv", "part,length,width\nside,720,300\nshelf,564,280\ntop,600,300\n"),
  file("notes.md", "# Bookshelf\n\nSand to 180 grit before the first coat.\n".repeat(5)),
  file("hardware.txt", "8 x confirmat screws\n4 x shelf pins\n"),
];
