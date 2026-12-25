const DOT = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#1650ea"/></svg>`;

export const sampleFiles = async () => [{ name: "dot.svg", blob: new Blob([DOT], { type: "image/svg+xml" }), type: "image/svg+xml" }];
