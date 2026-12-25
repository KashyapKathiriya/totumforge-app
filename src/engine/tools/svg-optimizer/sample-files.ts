const DRAWING = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Drawn for the TotumForge sample -->
<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
  <metadata>Editor notes</metadata>
  <g id="house">
    <rect id="wall" x="50.000000" y="70.000000" width="140.000000" height="80.000000" fill="#c9a27a"/>
    <path id="roof" d="M 40.000000 70.000000 L 120.000000 14.000000 L 200.000000 70.000000 Z" fill="#8a5a34"/>
    <circle id="window" cx="90.000000" cy="100.000000" r="14.000000" fill="#d5dedb"/>
  </g>
</svg>
`;

export const sampleFiles = async () => [{ name: "house.svg", blob: new Blob([DRAWING], { type: "image/svg+xml" }), type: "image/svg+xml" }];
