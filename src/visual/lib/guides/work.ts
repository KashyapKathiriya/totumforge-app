import type { Guide } from "./types";

export const WORK_GUIDES: Guide[] = [
  {
    slug: "tidy-messy-text",
    title: "Tidy text pasted from anywhere",
    tool: "text-cleaner",
    summary: "Fix stray spaces, blank lines, curly quotes and invisible characters in one pass.",
    intro:
      "Text copied from a PDF, an email or a chat brings baggage: doubled spaces, runs of empty lines and characters you cannot see that break searches and code.",
    sections: [
      {
        id: "clean",
        heading: "Clean it",
        blocks: [
          { steps: ["Paste the text into Input.", "Switch on the fixes you need. The result updates as you go.", "Read the status line to see how many characters changed, then copy."] },
          {
            example: {
              caption: "Default settings",
              inputs: { text: "  Bar   clamp  \n\n\n\nHex bit set \n" },
              output: "Bar clamp\n\nHex bit set",
            },
          },
        ],
      },
      {
        id: "options",
        heading: "What each switch does",
        blocks: [
          {
            table: {
              head: ["Switch", "Effect", "Turn it off when"],
              rows: [
                ["Trim each line", "Removes spaces at both ends.", "Indentation matters, as in code."],
                ["Collapse repeated spaces", "Several spaces or tabs become one space.", "Columns are lined up with spaces."],
                ["Blank lines", "Keep all, keep one, or remove all.", "—"],
                ["Remove repeated lines", "Keeps the first of each identical line.", "Repeats mean something, as in a log."],
                ["Straighten quotes", "Turns “ ” ‘ ’ into \" and '.", "The text is for publishing."],
                ["Remove hidden characters", "Strips zero-width spaces and direction marks.", "Rarely. It is under More options."],
              ],
            },
          },
          { p: "Joiners that hold emoji and Indic or Arabic letters together are kept, so cleaning does not break words." },
        ],
      },
      {
        id: "dedupe",
        heading: "Make a list unique",
        blocks: [
          {
            example: {
              caption: "Remove repeated lines",
              inputs: { text: "ada@example.com\nben@example.com\nada@example.com" },
              options: { unique: true },
              output: "ada@example.com\nben@example.com",
            },
          },
          { tip: "Lines must match exactly, including capitals. To sort the list as well, send it on to Line tools." },
        ],
      },
    ],
    related: ["clean-a-csv-file", "test-a-regular-expression", "read-text-from-an-image"],
  },
  {
    slug: "clean-a-csv-file",
    title: "Clean a CSV before you import it",
    tool: "csv-cleaner",
    summary: "Trim cells, drop duplicates and empty rows, and make every date look the same.",
    intro: "Imports fail on the small things: a space before a name, the same customer twice, dates written three ways. Fix them all at once and see exactly what changed.",
    sections: [
      {
        id: "clean",
        heading: "Clean the table",
        blocks: [
          {
            steps: [
              "Paste CSV text or cells copied from a spreadsheet. The separator is detected.",
              "Keep First row is a heading on if the first line names the columns.",
              "Choose the fixes, then set Show to Change report and read it before you trust the result.",
              "Switch Show back to Cleaned table and copy it.",
            ],
          },
          {
            example: {
              caption: "Spaces, a repeat and an empty row",
              inputs: { table: "name,city\n Ada Park ,Leeds\nAda Park,Leeds\n,\nCy Moss, York " },
              output: "name,city\nAda Park,Leeds\nCy Moss,York",
            },
          },
        ],
      },
      {
        id: "dates",
        heading: "Dates without guessing",
        blocks: [
          { p: "Write dates as 2026-03-09 rewrites columns that are mostly dates into the unambiguous ISO form. A value such as 3/4/2026 could be March or April. With Work it out, the tool looks for a proof elsewhere in the column, such as 14/03. If there is none, the cell is left as it was and counted as unclear." },
          { tip: "If you know where the file came from, set Dates like 3/4/2026 to Day first or Month first." },
          {
            example: {
              caption: "14/03 proves that the day comes first",
              inputs: { table: "joined\n14/03/2026\n3/4/2026" },
              output: "joined\n2026-03-14\n2026-04-03",
            },
          },
        ],
      },
      {
        id: "blanks",
        heading: "Blanks and repeats",
        blocks: [
          {
            list: [
              "Blank cells can stay, copy the value from above (handy for grouped reports), or take a fixed text such as N/A.",
              "Repeats are removed before blanks are filled, so filling never creates false duplicates.",
              "Under More options, Repeats ignore capitals treats ADA and ada as the same row.",
              "Tables over one million cells must be cleaned in parts.",
            ],
          },
        ],
      },
    ],
    related: ["format-and-check-json", "tidy-messy-text", "turn-any-file-into-another"],
  },
  {
    slug: "make-a-strong-password",
    title: "Make a strong password",
    tool: "password-generator",
    summary: "Random passwords made on your device, with a length that actually holds up.",
    intro: "A password you invent is easier to guess than it feels. Let the device's secure random generator choose, and keep the result in a password manager.",
    sections: [
      {
        id: "make",
        heading: "Make one",
        blocks: [
          {
            steps: [
              "Set Length. 20 is a good default.",
              "Keep lowercase, uppercase, numbers and symbols on unless a site refuses some of them.",
              "Copy one of the results, or choose Generate again.",
            ],
          },
          { p: "Every password contains at least one character of each kind that is switched on, and each valid password is equally likely." },
        ],
      },
      {
        id: "length",
        heading: "Length beats cleverness",
        blocks: [
          { p: "The status line shows the strength in bits. Each extra bit doubles the guessing work." },
          {
            table: {
              head: ["Bits", "Rating", "Use"],
              rows: [
                ["Under 50", "Weak", "Not for any account."],
                ["50 to 74", "Fair", "Low-value accounts with rate limiting."],
                ["75 and over", "Strong", "Email, banking, password manager entries."],
              ],
            },
          },
        ],
      },
      {
        id: "site-rules",
        heading: "When a site is picky",
        blocks: [
          {
            list: [
              "Skip look-alikes (under More options) leaves out l, I, 1, O and 0, useful for passwords typed from paper.",
              "Symbols to use lets you allow only the symbols the site accepts.",
              "For a password you have to remember, use Passphrase generator instead: several random words are easier to type and recall.",
            ],
          },
          { warning: "Use a different password for every account and turn on two-step sign-in where you can. This tool is never recorded in history, so copy what you need before you leave." },
        ],
      },
    ],
    related: ["read-a-jwt", "remove-location-from-photos", "rename-many-files"],
  },
  {
    slug: "rename-many-files",
    title: "Rename many files at once",
    tool: "bulk-rename",
    summary: "Number, date and rewrite a whole folder's names, with a list to undo it.",
    intro: "Three hundred files called IMG_something are hard to search. Give them a pattern once. You get renamed copies in a ZIP, and your originals are not touched.",
    sections: [
      {
        id: "pattern",
        heading: "Write a pattern",
        blocks: [
          { steps: ["Add the files in the order you want them numbered.", "Type a New name using the tags below.", "Set Number from and Digits, then run and download renamed.zip."] },
          {
            table: {
              head: ["Tag", "Becomes"],
              rows: [
                ["{name}", "The old name without its extension"],
                ["{n}", "A running number, padded to Digits"],
                ["{date}", "Today, or what you type under Date"],
                ["{taken}", "The day a photo was taken, or the date above if the file does not say"],
                ["{ext}", "The extension. If you leave it out, it is added at the end for you"],
              ],
            },
          },
          { code: "{taken}_holiday_{n}\n→ 2026-08-14_holiday_01.jpg", label: "For example" },
        ],
      },
      {
        id: "replace",
        heading: "Change part of a name",
        blocks: [
          { p: "Find and Replace with edit the old name before the pattern is applied. Turn on Regular expression for groups, for example Find (\\d+) - (.*) and Replace with $2 $1." },
          { p: "Letters changes the case: lower, UPPER, Title, kebab-case or snake_case. Names that would collide are made unique for you." },
        ],
      },
      {
        id: "undo",
        heading: "Keep a way back",
        blocks: [
          { p: "Add a list for undoing puts rename-list.csv in the ZIP with each new and old name. Keep it until you are sure." },
          { tip: "Up to 2,000 files and 500 MB together. Split larger sets." },
        ],
      },
    ],
    related: ["test-a-regular-expression", "merge-and-reorder-pages", "pick-an-image-format"],
  },
  {
    slug: "plan-a-meeting-across-time-zones",
    title: "Plan a meeting across time zones",
    tool: "time-zones",
    summary: "Convert a time for everyone and find the hours when all of them are at work.",
    intro: "Clock changes start on different weeks in different countries, so mental arithmetic goes wrong exactly when it matters. Let the zone rules do it.",
    sections: [
      {
        id: "convert",
        heading: "Convert a time",
        blocks: [
          {
            steps: [
              "Type the Date and time, such as 2027-01-15 15:00, 3pm or now.",
              "List Places, one per line: a city or a zone name such as America/Denver. The time is read in the first one.",
              "Read each place's day, time, offset and whether daylight saving applies.",
            ],
          },
          {
            example: {
              caption: "3 pm in London, in winter",
              inputs: { when: "2027-01-15 15:00", zones: "London\nNew York\nAsia/Kolkata" },
              output: "New York (America/New_York): Fri, 15 Jan 2027, 10:00\nKolkata (Asia/Kolkata): Fri, 15 Jan 2027, 20:30",
            },
          },
          { tip: "Set Time is in when the time was given in a place that is not first on your list." },
        ],
      },
      {
        id: "overlap",
        heading: "Find shared working hours",
        blocks: [
          { p: "Switch Work out to Shared hours and set when work starts and ends. The result shows the longest stretches when the most places are at work, and marks next-day times and weekends. If no time suits everyone, it says how many it can cover." },
          { warning: "Include the date of the meeting, not today's. The offset between two cities can differ by an hour in the weeks when only one has changed its clocks." },
        ],
      },
      {
        id: "write",
        heading: "Writing the invite",
        blocks: [
          { list: ["Send the date as well as the time: it may already be tomorrow for someone.", "Name the city, not an abbreviation. “IST” means three different zones.", "For a repeating meeting, check again after the spring and autumn changes."] },
        ],
      },
    ],
    related: ["make-an-invoice", "tidy-messy-text", "clean-a-csv-file"],
  },
  {
    slug: "compress-a-video",
    title: "Make a video small enough to send",
    tool: "video-compressor",
    summary: "Aim for a file size or a quality, and choose what to give up first.",
    intro: "Phone videos run to hundreds of megabytes. Most of that can go before anyone notices, if you lower the right thing.",
    sections: [
      {
        id: "compress",
        heading: "Compress it",
        blocks: [
          {
            steps: [
              "Choose a video. MP4 (H.264) and WebM work; MKV, AVI and some MOV files do not play in browsers.",
              "Set Aim for to A file size and type the Target size in MB, or to A quality.",
              "Choose Height, Frames a second, whether to Keep the sound, and the format.",
              "Choose Compress video and keep the tab in front until it finishes.",
            ],
          },
          { warning: "The video is played through once and recorded again, so compressing takes as long as the video lasts. A ten minute clip takes about ten minutes." },
        ],
      },
      {
        id: "tradeoffs",
        heading: "What to lower first",
        blocks: [
          {
            table: {
              head: ["Change", "Saves", "Cost"],
              rows: [
                ["Height 1080p to 720p", "A lot", "Hard to notice on a phone"],
                ["30 to 24 frames a second", "Some", "Fine for talking; less smooth for sport"],
                ["Turn off sound", "Little", "Only for silent clips"],
                ["Trim the ends first", "As much as you cut", "None"],
              ],
            },
          },
          { p: "Browsers only aim at a bit rate, so the result lands near the target, not exactly on it. If you have a hard limit, ask for a bit less. Very long videos cannot be squeezed into very small files, and the tool tells you the smallest size it can try." },
          { tip: "Cut dead time with Trim video before compressing: fewer seconds is less to record and a smaller file." },
        ],
      },
    ],
    related: ["shrink-a-pdf-for-email", "turn-any-file-into-another", "pick-an-image-format"],
  },
  {
    slug: "make-an-invoice",
    title: "Make a clean PDF invoice",
    tool: "invoice-maker",
    summary: "Type the items one per line and get a numbered invoice with tax and totals.",
    intro: "For a freelancer or a small shop, an invoice needs to be clear, complete and quick. No account and no template to fight.",
    sections: [
      {
        id: "items",
        heading: "Write the items",
        blocks: [
          { p: "One item per line: description, quantity, price, and optionally a tax rate for that line. Commas separate them, and cells pasted from a spreadsheet work too." },
          { code: "Oak wall shelf,2,45.00\nFitting and finishing,3.5,20\nDelivery,1,12,0", label: "Items" },
          { tip: "If a description contains a comma, put it in quotes: \"Shelf, oak\",2,45." },
        ],
      },
      {
        id: "details",
        heading: "Fill in the rest",
        blocks: [
          {
            steps: [
              "Give an Invoice number and the Date, and a Due date on or after it.",
              "Fill Bill to with the customer's name, then their address, one line each.",
              "Under Options, set Your business, Currency, Tax %, what the tax is called, Discount % and paper size. Add a logo if you have one.",
              "Add payment details in Notes, then download the PDF.",
            ],
          },
          { tip: "Turn on power mode to save your business details as a preset, so you type them only once." },
        ],
      },
      {
        id: "check",
        heading: "Before you send it",
        blocks: [
          {
            list: [
              "Invoice numbers should run in order with no gaps or repeats. Keep a simple list.",
              "Say how to pay and by when.",
              "Tax rules differ by country: check which details yours requires, such as a tax registration number, and put them under Your business or Notes.",
            ],
          },
        ],
      },
    ],
    related: ["plan-a-meeting-across-time-zones", "merge-and-reorder-pages", "clean-a-csv-file"],
  },
  {
    slug: "read-text-from-an-image",
    title: "Copy the text out of a picture",
    tool: "ocr-extract",
    summary: "Turn a photo, scan or screenshot into text you can edit, with recognition that runs in your browser.",
    intro: "A screenshot of an error, a photographed receipt, a scanned page: the words are there, but you cannot select them. Text recognition reads them without the picture leaving your device.",
    sections: [
      {
        id: "read",
        heading: "Read the text",
        blocks: [
          {
            steps: [
              "Add an image.",
              "Pick the Language: English, Hindi, both, or Spanish.",
              "Set What is in the image: a page, one block, one line or scattered words.",
              "Run it, then check the result against the picture and copy.",
            ],
          },
          { p: "The first time, the recognition files are downloaded from this site (about 7 MB, plus 2 MB for another language), and only after you agree. After that it works offline." },
        ],
      },
      {
        id: "better",
        heading: "Get better results",
        blocks: [
          {
            table: {
              head: ["Problem", "Fix"],
              rows: [
                ["Tilted photo", "Turn on Straighten a tilted image."],
                ["Words broken across lines", "Turn off Keep line breaks to join paragraphs."],
                ["Menus or signs", "Choose Scattered words."],
                ["Low confidence", "Retake in even light, straight on, and crop to the text."],
              ],
            },
          },
          { warning: "Recognition is made for printed text. Handwriting is unreliable. Check numbers, names and codes by eye: 0 and O, and 1 and l, are easy to confuse." },
          { p: "For a scanned PDF, use OCR to searchable PDF instead, which makes the document searchable." },
        ],
      },
    ],
    related: ["remove-text-from-a-pdf", "tidy-messy-text", "turn-any-file-into-another"],
  },
  {
    slug: "draw-a-flowchart",
    title: "Draw a flowchart",
    tool: "flowchart",
    summary: "Sketch a process by dragging shapes or typing Mermaid, then save it as a picture or for draw.io.",
    intro: "A chart shows the branch that a paragraph hides. Start by dragging shapes, or write a few lines of text and let the layout draw itself.",
    sections: [
      {
        id: "draw",
        heading: "Draw it",
        blocks: [
          {
            steps: [
              "Add a shape from the strip, or double-click empty space.",
              "Type its words and press Enter. Shift+Enter starts a new line.",
              "Drag from a dot on the edge of a shape to another shape to join them. Let go over empty space to make the next step.",
              "Double-click an arrow to label it, such as yes or no.",
              "Choose Tidy up to lay everything out, and switch between Top to bottom and Left to right.",
            ],
          },
          {
            table: {
              head: ["Keys", "Action"],
              rows: [
                ["Enter or F2", "Rename the selected shape"],
                ["Delete", "Remove the selection"],
                ["Ctrl or ⌘ + D", "Duplicate"],
                ["Ctrl or ⌘ + Z / Y", "Undo / redo"],
                ["Ctrl or ⌘ + A", "Select everything"],
              ],
            },
          },
        ],
      },
      {
        id: "text",
        heading: "Or type it",
        blocks: [
          { p: "Open Text to see the chart as Mermaid. Edits in either place update the other. While the text is incomplete, the drawing keeps the last version that worked." },
          { code: 'flowchart TD\n a(["Order arrives"]) --> b{"In stock?"}\n b -->|"yes"| c["Pack it"]\n b -->|"no"| d["Order more"]\n d -.-> b', label: "Mermaid" },
          { p: "Groups (subgraphs) are not kept yet." },
        ],
      },
      {
        id: "save",
        heading: "Save and share",
        blocks: [
          { list: ["PNG or SVG for documents and slides. SVG stays sharp at any size.", "draw.io or Mermaid to keep editing elsewhere. You can also open both here.", "JSON to store the chart exactly. Your current chart is also saved in this browser."] },
          { tip: "Keep one question in each diamond, and let every branch end somewhere." },
        ],
      },
    ],
    related: ["format-and-check-json", "plan-a-meeting-across-time-zones", "make-a-social-picture"],
  },
];
