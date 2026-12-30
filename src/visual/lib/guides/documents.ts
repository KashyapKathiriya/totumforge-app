import type { Guide } from "./types";

export const DOCUMENT_GUIDES: Guide[] = [
  {
    slug: "shrink-a-pdf-for-email",
    title: "Shrink a PDF for email",
    tool: "pdf-compress",
    summary: "Get a heavy PDF under an attachment or upload limit while keeping the text sharp.",
    intro:
      "Most PDFs are heavy because of their pictures: scans and photos saved far sharper than any screen needs. Shrinking those is where the savings are. The text stays as text.",
    sections: [
      {
        id: "shrink",
        heading: "Shrink by quality",
        blocks: [
          {
            steps: [
              "Add one or more PDFs. Each is compressed on its own.",
              "Leave Aim for on Quality, keep Shrink pictures on and start with Screen, 150 DPI at 75% quality.",
              "Run the tool, check the before and after sizes, then open the result and look through it.",
            ],
          },
          {
            table: {
              head: ["Sharpness", "Good for"],
              rows: [
                ["Small, 96 DPI", "Reading on a screen, when size matters most."],
                ["Screen, 150 DPI", "The usual choice. Fine on screen and in casual printing."],
                ["Office printing, 220 DPI", "Documents that will be printed."],
                ["Print, 300 DPI", "Printing with fine detail. Saves the least."],
              ],
            },
          },
        ],
      },
      {
        id: "target",
        heading: "Fit under an exact limit",
        blocks: [
          { p: "Some forms take at most 200 KB, or a mail server stops at 20 MB. Set Aim for to Target size and type the Largest size in KB, from 10 to 20,000." },
          { p: "The tool first packs the file without touching any picture. Only if that is not enough does it step the pictures down until the result fits. If nothing fits without losing text, you are told, and you get the smallest version." },
        ],
      },
      {
        id: "still-large",
        heading: "Still too large?",
        blocks: [
          {
            list: [
              "A file that is mostly text has little to remove. Some pictures are also left alone, when redrawing them would change their colors.",
              "Split the file with Split PDF and send it in parts.",
              "Remove pages you do not need with Extract PDF pages or Organize PDF pages first.",
              "Locked file? Type its password under More options. The compressed copy is not locked, so protect it again if it needs to be.",
            ],
          },
          { tip: "If compressing would not make the file smaller, your original is returned untouched." },
        ],
      },
    ],
    related: ["merge-and-reorder-pages", "remove-text-from-a-pdf", "compress-a-video"],
  },
  {
    slug: "merge-and-reorder-pages",
    title: "Merge PDF files",
    tool: "pdf-merge",
    summary: "Join several PDFs in your order, take only some pages and keep the result easy to navigate.",
    intro:
      "An application wants one file, or a report lives in five. Merge them on your own device, choosing pages as you go, with no page limit from a server and no watermark.",
    sections: [
      {
        id: "join",
        heading: "Join the files",
        blocks: [
          {
            steps: [
              "Add two or more PDFs.",
              "Put them in the order you want. The result follows the list from top to bottom.",
              "Set File name, run the tool and download.",
            ],
          },
        ],
      },
      {
        id: "pages",
        heading: "Take only some pages",
        blocks: [
          { p: "Every file in the list has its own Pages box. Leave it empty for the whole file. Ranges are separated by commas, and the order you type is the order you get." },
          {
            table: {
              head: ["Pages box", "Result"],
              rows: [
                ["(empty)", "Every page"],
                ["1", "The first page only"],
                ["1-3, 8", "Pages 1, 2, 3 and 8"],
                ["5-2", "Pages 5, 4, 3, 2, in that order"],
              ],
            },
          },
        ],
      },
      {
        id: "bookmarks",
        heading: "Help readers find their way",
        blocks: [
          { p: "Add a bookmark for each file is on by default. Each bookmark is named after its source file, so rename files before adding them: “03 Payslips.pdf” gives a clearer outline than “scan0007.pdf”." },
          { tip: "Locked files ask for their password in the list. Type it and merge again." },
        ],
      },
      {
        id: "after",
        heading: "After merging",
        blocks: [
          {
            list: [
              "Number the pages with Page numbers and headers so people can cite them.",
              "Run Compress PDF if the joined file is too large to send.",
              "Form fields and bookmarks of the source files may not carry over, so open the result and check them.",
            ],
          },
        ],
      },
    ],
    related: ["shrink-a-pdf-for-email", "remove-text-from-a-pdf", "rename-many-files"],
  },
  {
    slug: "remove-text-from-a-pdf",
    title: "Remove text from a PDF for good",
    tool: "pdf-redact",
    summary: "A black box on top hides nothing. Redact so the words are really gone, then prove it.",
    intro:
      "Drawing a rectangle over an account number in a PDF editor leaves the number in the file, ready to be copied out. Real redaction removes the content itself.",
    sections: [
      {
        id: "why",
        heading: "Why a black box fails",
        blocks: [
          { p: "A PDF is a list of drawing instructions. A box is one more instruction after the text, so the text is still there for anyone who selects, searches or extracts it. This tool instead turns every page into a picture and paints the marked areas into the pixels." },
        ],
      },
      {
        id: "redact",
        heading: "Mark and redact",
        blocks: [
          {
            steps: [
              "Open the PDF. It takes up to 300 pages.",
              "Under Words to remove everywhere, type one term per line, then choose Show matches to see what will go.",
              "Drag over a page to mark anything else: signatures, photos, or words inside a scan. You can also add an area by numbers, as percentages of the page.",
              "Choose Redact and download.",
            ],
          },
          { warning: "Search cannot read words inside pictures or scans. Draw over those by hand. A term that is not found stops the run, so a typo cannot slip through." },
          { p: "A match blacks out the whole run of text that holds it, so you may lose a little more than the word itself." },
        ],
      },
      {
        id: "check",
        heading: "Check before you share",
        blocks: [
          { p: "The tool reopens its own result and refuses to hand it over if any text, links, notes, bookmarks or attachments remain. It cannot know what you forgot to mark, so:" },
          {
            list: [
              "Page through the whole result, including headers, footers and the last page.",
              "Look for the same detail spelled another way, such as a name with initials.",
              "Rename the file if the name itself gives something away.",
              "Keep the original somewhere safe. Redaction cannot be undone.",
            ],
          },
          { tip: "The result has no selectable text. If readers need to search it, run it through OCR to searchable PDF afterwards." },
        ],
      },
    ],
    related: ["merge-and-reorder-pages", "remove-location-from-photos", "read-text-from-an-image"],
  },
  {
    slug: "turn-any-file-into-another",
    title: "Turn one kind of file into another",
    tool: "convert-anything",
    summary: "Documents, sheets, data, pictures, subtitles, maps and archives, converted without an upload.",
    intro:
      "Someone sends a .heic, a .docx or a .geojson and you need something else. You do not need to know which converter does it: drop the file and only the formats it can become are offered.",
    sections: [
      {
        id: "convert",
        heading: "Convert a file",
        blocks: [
          {
            steps: [
              "Drop the file, or several at once.",
              "Check the label beside each name. The type is read from the file's contents, so a wrong extension does not matter.",
              "Under Turn into, pick a format. Then download each result, or all of them together.",
            ],
          },
          { p: "With several files, only formats they all share are offered. If there are none, convert each kind on its own." },
        ],
      },
      {
        id: "choose",
        heading: "Choosing the target",
        blocks: [
          {
            table: {
              head: ["If you need", "Pick"],
              rows: [
                ["It to look the same everywhere", "PDF"],
                ["To edit the words", "Word, or Markdown for plain writing"],
                ["To open a table anywhere", "CSV"],
                ["A spreadsheet to work on in Excel", "Excel"],
                ["A photo that any app opens", "JPEG"],
                ["A smaller picture for the web", "WebP"],
              ],
            },
          },
          { warning: "A conversion can only carry what both formats can hold. Going from a rich document to plain text or CSV drops layout, styling and pictures. Keep the original." },
        ],
      },
    ],
    related: ["pick-an-image-format", "clean-a-csv-file", "shrink-a-pdf-for-email"],
  },
];
