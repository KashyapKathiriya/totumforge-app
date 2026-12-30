import type { Guide } from "./types";

export const PICTURE_GUIDES: Guide[] = [
  {
    slug: "remove-location-from-photos",
    title: "Remove location data from photos",
    tool: "image-metadata-remover",
    summary: "Photos can record where and when they were taken. Strip that before you share them.",
    intro:
      "A phone photo of something you are selling can carry the coordinates of your home. Marketplaces and chat apps do not all remove it, so clean the file yourself.",
    sections: [
      {
        id: "hidden",
        heading: "What hides in a photo",
        blocks: [
          {
            list: [
              "Location: GPS coordinates, if the camera had location access.",
              "Camera details: make, model, settings and the time of the shot.",
              "Editing and author details: the software used, names and comments.",
              "Hidden extra data: some phones tuck a short video or a second image after the picture.",
            ],
          },
        ],
      },
      {
        id: "clean",
        heading: "Clean the photos",
        blocks: [
          {
            steps: [
              "Add JPEG, PNG or WebP files. You can add many at once.",
              "Run the tool. The status line lists what was removed from each.",
              "Share the downloaded “-clean” copies, not the originals.",
            ],
          },
          { p: "The picture data is copied as it is, so nothing is recompressed and no quality is lost. A sideways photo keeps the one value that says which way is up." },
          { tip: "HEIC from an iPhone? Convert it to JPEG first, then clean the result." },
        ],
      },
      {
        id: "color",
        heading: "The color profile",
        blocks: [{ p: "Keep the color profile is on by default. The profile describes colors, not you, and without it wide-gamut photos can look washed out." }],
      },
      {
        id: "visible",
        heading: "What this cannot hide",
        blocks: [
          { warning: "Street signs, house numbers, faces, screens and reflections are part of the picture. Crop or blur them with Crop image or Photo editor before sharing." },
        ],
      },
    ],
    related: ["pick-an-image-format", "remove-text-from-a-pdf", "make-a-social-picture"],
  },
  {
    slug: "pick-an-image-format",
    title: "Pick the right image format",
    tool: "image-converter",
    summary: "WebP, JPEG or PNG: which to use, at what quality, and how to convert.",
    intro: "The wrong format makes a page slow or a logo fuzzy. The choice depends on what is in the picture and where it has to open.",
    sections: [
      {
        id: "which",
        heading: "Which one",
        blocks: [
          {
            table: {
              head: ["Format", "Best for", "Transparency", "Watch out"],
              rows: [
                ["WebP", "Most pictures on the web", "Yes", "Some older software cannot open it."],
                ["JPEG", "Photos that must open anywhere", "No", "Smears sharp edges and text; loses a little each time it is saved."],
                ["PNG", "Screenshots, logos, line art", "Yes", "Lossless, so photos become very large."],
              ],
            },
          },
        ],
      },
      {
        id: "quality",
        heading: "Choosing a quality",
        blocks: [
          { p: "Quality applies to WebP and JPEG. Start at 80. Compare the result at full size, then lower it in steps of 10 until you see flaws, and go back one step." },
          { tip: "Zoom in on edges, faces and flat skies. Blocks and halos show there first." },
        ],
      },
      {
        id: "convert",
        heading: "Convert",
        blocks: [
          {
            steps: [
              "Add PNG, JPEG, WebP, AVIF, BMP, HEIC, SVG or GIF files. A GIF keeps only its first frame.",
              "Choose Save as, and Quality for WebP or JPEG.",
              "For JPEG, pick a color to Fill transparent areas, since JPEG cannot store them.",
              "Run, then compare before and after. The status line shows both sizes.",
            ],
          },
          { p: "Pictures up to 100 megapixels are accepted. The dimensions do not change; to make a picture smaller in pixels, use Resize image." },
        ],
      },
    ],
    related: ["remove-location-from-photos", "turn-any-file-into-another", "make-a-social-picture"],
  },
  {
    slug: "make-a-social-picture",
    title: "Make a picture for a social post",
    tool: "social-image",
    summary: "A titled card at the right size for each platform, readable even as a thumbnail.",
    intro: "Links with a picture get noticed. Make one from a title and three colors, at the exact size the platform expects.",
    sections: [
      {
        id: "make",
        heading: "Make it",
        blocks: [
          {
            steps: [
              "Type a Title, then a Subtitle or Footer if you like.",
              "Choose the Size and a Template.",
              "Set Background, Text and Accent colors and the Font.",
              "Pick Save as and download. Use PNG for crisp text, SVG to edit it later.",
            ],
          },
          {
            table: {
              head: ["Size", "Pixels"],
              rows: [
                ["Link preview (Open Graph)", "1200 × 630"],
                ["Square post", "1080 × 1080"],
                ["Portrait post", "1080 × 1350"],
                ["Story or reel", "1080 × 1920"],
                ["X post", "1600 × 900"],
                ["YouTube thumbnail / banner", "1280 × 720 / 2560 × 1440"],
                ["LinkedIn cover", "1584 × 396"],
                ["Pinterest pin", "1000 × 1500"],
              ],
            },
          },
        ],
      },
      {
        id: "readable",
        heading: "Make it readable",
        blocks: [
          {
            list: [
              "Keep the title to about eight words. Phones show the picture very small.",
              "Check the text and background with Contrast checker and aim for 4.5:1 or more.",
              "Turn on Show the safe area while you work, so that nothing sits where the app draws buttons or crops. Turn it off before you download.",
            ],
          },
        ],
      },
    ],
    related: ["check-color-contrast", "pick-an-image-format", "remove-location-from-photos"],
  },
  {
    slug: "check-color-contrast",
    title: "Check that text is readable",
    tool: "contrast-checker",
    summary: "Test two colors against WCAG, read the APCA score and get the nearest color that passes.",
    intro: "Pale grey text looks elegant on a good monitor and vanishes on a phone in sunlight. A contrast ratio tells you before your readers do.",
    sections: [
      {
        id: "check",
        heading: "Check a pair",
        blocks: [
          { steps: ["Enter the Text color and the Background.", "Read the ratio and the pass or fail lines.", "If it fails, use a suggested color."] },
          {
            example: {
              caption: "Mid grey on white",
              inputs: { text: "#8a8f98", background: "#ffffff" },
              output: "AA normal text: Fail\nAA large text: Pass\nAAA normal text: Fail",
            },
          },
        ],
      },
      {
        id: "thresholds",
        heading: "What you need",
        blocks: [
          {
            table: {
              head: ["Content", "AA", "AAA"],
              rows: [
                ["Normal text", "4.5:1", "7:1"],
                ["Large text (24 px, or 18.66 px bold)", "3:1", "4.5:1"],
                ["Icons, borders of controls, focus rings", "3:1", "—"],
              ],
            },
          },
          { p: "The APCA line is a newer measure that treats light-on-dark differently from dark-on-light. Use it as a second opinion; conformance today is judged by WCAG." },
        ],
      },
      {
        id: "fix",
        heading: "Fix a failing pair",
        blocks: [
          { p: "Set Suggest colors that reach to 3:1, 4.5:1 or 7:1. The tool keeps the hue and moves lightness as little as possible, for the text or for the background, so your palette still looks like yours." },
          { tip: "Check both themes, hover states and placeholder text. They are where contrast usually fails." },
        ],
      },
    ],
    related: ["make-a-social-picture", "pick-an-image-format", "tidy-messy-text"],
  },
];
