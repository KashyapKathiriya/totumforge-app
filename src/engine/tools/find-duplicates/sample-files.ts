/** A few notes, two of them copied. */
export async function sampleFiles() {
  const file = (name: string, text: string) => ({ name, blob: new Blob([text]), type: "text/plain" });
  const list = "oak 12\nash 4\nglue 2\n";
  return [
    file("plans/cutting-list.txt", list),
    file("backup/cutting-list (1).txt", list),
    file("plans/notes.txt", "Sand before oiling.\n"),
    file("old/notes.txt", "Sand before oiling.\n"),
    file("plans/same-size.txt", "oak 21\nash 4\nglue 2\n"),
  ];
}
