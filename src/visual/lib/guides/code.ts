import type { Guide } from "./types";

export const CODE_GUIDES: Guide[] = [
  {
    slug: "format-and-check-json",
    title: "Format and check JSON",
    tool: "json-formatter",
    summary: "Make a one-line response readable, find what breaks it, and compare two versions.",
    intro:
      "An API answers with one long line, or a config file refuses to load. The formatter lays the text out again without turning it into objects first, so key order and long numbers survive exactly as written.",
    sections: [
      {
        id: "format",
        heading: "Make it readable",
        blocks: [
          {
            steps: [
              "Paste the JSON into Input, or drop a .json file anywhere on the page.",
              "Under Indent, pick 2, 4 or Tab. Pick Minify to go the other way and strip every space.",
              "Read the status line: it shows the number of lines and the size before and after.",
              "Copy the result, or use Send to and pass it on to another tool.",
            ],
          },
          { example: { caption: "Indent 2", inputs: { text: '{"sku":"BIT-08","qty":2,"tags":["new"]}' }, output: '{\n  "sku": "BIT-08",\n  "qty": 2,\n  "tags": [\n    "new"\n  ]\n}' } },
          { tip: "Large document? Switch the output to Tree and fold the branches you do not care about." },
        ],
      },
      {
        id: "errors",
        heading: "Find the error",
        blocks: [
          { p: "When the text is not valid JSON, the message gives the line and column. JSON is much stricter than JavaScript, and these account for most failures:" },
          {
            table: {
              head: ["Mistake", "Wrong", "Right"],
              rows: [
                ["Trailing comma", '{"a": 1,}', '{"a": 1}'],
                ["Single quotes", "{'a': 'x'}", '{"a": "x"}'],
                ["Bare key", "{a: 1}", '{"a": 1}'],
                ["Comment", '{"a": 1} // note', '{"a": 1}'],
                ["Special values", '{"a": NaN}', '{"a": null}'],
              ],
            },
          },
          { p: "If the reported line looks fine, look one line up. A missing comma or bracket is only noticed when the next token arrives." },
        ],
      },
      {
        id: "numbers",
        heading: "Why long numbers stay intact",
        blocks: [
          { p: "Many viewers parse with the browser's number type, which silently rounds integers above 9,007,199,254,740,991. Database ids often pass that. This tool rewrites the original characters, so an id comes out as it went in." },
          { example: { caption: "A 19 digit id", inputs: { text: '{"id":1234567890123456789}' }, output: '{\n  "id": 1234567890123456789\n}' } },
        ],
      },
      {
        id: "compare",
        heading: "Compare two versions",
        blocks: [
          {
            steps: [
              "Paste the first version, turn on Sort keys and copy the result.",
              "Do the same for the second version.",
              "Put both into JSON diff. Keys that only changed order no longer show up as changes.",
            ],
          },
          { example: { caption: "Sort keys on, Minify", inputs: { text: '{"b":2,"a":1}' }, options: { sort: true, indent: "0" }, output: '{"a":1,"b":2}' } },
          { tip: "In the search box, type json or minify followed by your text to run this without opening the page first." },
        ],
      },
    ],
    related: ["read-a-jwt", "test-a-regular-expression", "clean-a-csv-file"],
  },
  {
    slug: "read-a-jwt",
    title: "Read a JWT without sending it anywhere",
    tool: "jwt-decoder",
    summary: "See what a token claims, when it expires and whether its signature holds, on your own device.",
    intro:
      "A request returns 401 and you need to know why. A JSON Web Token is readable by anyone who holds it, so the answer is usually inside. Decoding it here means a live credential never leaves your computer.",
    sections: [
      {
        id: "anatomy",
        heading: "What is in a token",
        blocks: [
          { p: "Three Base64URL parts joined by dots: header.payload.signature. The header names the signing algorithm, the payload holds the claims, and the signature proves that someone with the key produced the other two." },
          { warning: "The first two parts are encoded, not encrypted. Never put a password or private data in a token. A token with five parts is encrypted (JWE), and only the service it was made for can open it." },
        ],
      },
      {
        id: "read",
        heading: "Read it",
        blocks: [
          {
            steps: [
              "Paste the token. A leading “Bearer ” or “Authorization:” is removed for you, and so are line breaks.",
              "Look at the status line first: Expired, Not expired, Not valid yet or Never expires.",
              "Read the time claims, shown in your time zone, then the other claims and the raw header and content.",
            ],
          },
          {
            table: {
              head: ["Claim", "Shown as", "What to check"],
              rows: [
                ["exp", "Expires", "Is it in the past? That alone explains most 401s."],
                ["nbf", "Valid from", "A server clock that runs behind rejects a new token."],
                ["iat", "Issued", "Is this the token you just asked for, or a cached one?"],
                ["iss", "Issuer", "Does it match the identity server you expect?"],
                ["aud", "Audience", "Is the API you are calling in this list?"],
                ["sub", "Subject", "The user or service the token stands for."],
              ],
            },
          },
        ],
      },
      {
        id: "verify",
        heading: "Check the signature",
        blocks: [
          { p: "Reading a token does not prove who made it. Put the key in Key to check with:" },
          {
            table: {
              head: ["Algorithm", "Key to paste"],
              rows: [
                ["HS256, HS384, HS512", "The shared secret. If it is stored as Base64, turn on The secret is Base64 under More options."],
                ["RS, PS, ES and EdDSA", "The public key, as PEM text starting with BEGIN PUBLIC KEY, or as a JWK."],
                ["none", "Nothing to check. Anyone could have written the token, so a server must refuse it."],
              ],
            },
          },
          { p: "The result says whether the signature is valid for that key. A mismatch usually means the wrong key, the wrong environment, or a secret that should have been Base64 decoded." },
        ],
      },
      {
        id: "safety",
        heading: "Treat tokens like passwords",
        blocks: [
          {
            list: [
              "A valid token can sign in as its owner until it expires.",
              "This tool is never written to history, and the key is never saved in presets.",
              "Do not paste live tokens into chats, tickets or sites that send them to a server. Cut off the signature if you must share one.",
            ],
          },
        ],
      },
    ],
    related: ["format-and-check-json", "test-a-regular-expression", "make-a-strong-password"],
  },
  {
    slug: "test-a-regular-expression",
    title: "Test a regular expression",
    tool: "regex-tester",
    summary: "Build a pattern on real text, read its groups and try a replacement before it reaches your code.",
    intro:
      "A pattern that works on one example often fails on the next. Test it against a real sample, including lines that should not match, and see exactly what each group captures.",
    sections: [
      {
        id: "try",
        heading: "Try the pattern",
        blocks: [
          {
            steps: [
              "Paste real text into Text, including a few lines that must not match.",
              "Type the Pattern. You can paste a literal such as /\\d+/gi and its flags are applied.",
              "Under Show, pick Matches in the text, List with groups, Text after replacing or What the pattern means.",
            ],
          },
          { p: "The patterns follow JavaScript syntax. A run that takes longer than two seconds is stopped, which usually means a pattern such as (a+)+ that backtracks without end." },
        ],
      },
      {
        id: "groups",
        heading: "Name your groups",
        blocks: [
          { p: "Named groups make the list readable and keep replacements working when you add another group." },
          {
            example: {
              caption: "List with groups",
              inputs: { text: "Due 2027-01-15", pattern: "(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})" },
              options: { show: "groups" },
              output: "1. 2027-01-15  at 4\n   year: 2027\n   month: 01\n   day: 15",
            },
          },
        ],
      },
      {
        id: "replace",
        heading: "Rewrite text",
        blocks: [
          { p: "Choose Text after replacing. In Replace with, $1 is the first group and $<name> is a named one." },
          {
            example: {
              caption: "Day first dates",
              inputs: { text: "Start 2027-01-15, end 2027-02-01", pattern: "(\\d{4})-(\\d{2})-(\\d{2})" },
              options: { show: "replace", replacement: "$3/$2/$1" },
              output: "Start 15/01/2027, end 01/02/2027",
            },
          },
        ],
      },
      {
        id: "flags",
        heading: "Flags",
        blocks: [
          {
            table: {
              head: ["Switch", "Flag", "Effect"],
              rows: [
                ["All matches", "g", "Find every match, not only the first."],
                ["Ignore case", "i", "A matches a."],
                ["^ and $ match each line", "m", "Anchor to lines instead of the whole text."],
                ["Dot matches line breaks", "s", "Let . cross lines."],
                ["Full Unicode", "u", "Needed for \\p{L} and friends. Turned on for you when the pattern uses them."],
              ],
            },
          },
        ],
      },
      {
        id: "pitfalls",
        heading: "Common pitfalls",
        blocks: [
          {
            list: [
              ".* is greedy and runs to the last possible end. Use .*? to stop at the first.",
              "A dot, plus, question mark or bracket that should be literal needs a backslash before it.",
              "To validate a whole value, anchor both ends with ^ and $, or a partial match will pass.",
            ],
          },
        ],
      },
    ],
    related: ["format-and-check-json", "tidy-messy-text", "rename-many-files"],
  },
];
