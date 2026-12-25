/** "Café, naïve, 12 €" as an old Windows program saves it. */
const WINDOWS = [67, 97, 102, 233, 44, 32, 110, 97, 239, 118, 101, 44, 32, 49, 50, 32, 128, 13, 10];

export const sampleFiles = async () => [{ name: "old-menu.txt", blob: new Blob([new Uint8Array(WINDOWS)], { type: "text/plain" }) }];
