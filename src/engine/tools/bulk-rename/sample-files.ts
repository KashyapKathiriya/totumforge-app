const file = (name: string) => ({ name, blob: new Blob([`Contents of ${name}\n`], { type: "text/plain" }), type: "text/plain" });

export const sampleFiles = async () => [file("IMG 0412 copy.txt"), file("IMG 0415 copy.txt"), file("IMG 0431.txt")];
