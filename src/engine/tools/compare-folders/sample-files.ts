const file = ([name, text]: [string, string]) => ({ name, blob: new Blob([text]), type: "text/plain" });

/** An older and a newer copy of a project, one after the other. The first has four files. */
export async function sampleFiles() {
  return (
    [
      ["plan.txt", "Bench 1400 mm"],
      ["cut-list.txt", "oak 12"],
      ["notes/glue.txt", "hide glue"],
      ["old-price.txt", "480"],
      ["plan.txt", "Bench 1500 mm"],
      ["cut-list.txt", "oak 12"],
      ["shop/glue.txt", "hide glue"],
      ["finish.txt", "oil twice"],
    ] as [string, string][]
  ).map(file);
}
