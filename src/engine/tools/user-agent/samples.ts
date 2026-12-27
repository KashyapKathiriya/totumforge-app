import type { Output, Sample } from "../../core/contract";

const reads = (name: string, ua: string, rows: Record<string, string | undefined>): Sample => ({
  name,
  inputs: { ua },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const WEBKIT = "AppleWebKit/537.36 (KHTML, like Gecko)";

const samples: Sample[] = [
  reads("Edge on Windows", `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.86`, {
    Browser: "Edge 131.0.2903.86",
    Engine: "Blink 131.0.0.0",
    System: "Windows 10 or 11",
    Device: "Desktop",
    Processor: "x86 64-bit",
  }),
  reads(
    "Safari on iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
    {
      Browser: "Safari 17.4",
      Engine: "WebKit 605.1.15",
      System: "iOS 17.4",
      Device: "Phone",
      Model: "Apple iPhone",
    },
  ),
  reads("Firefox on Linux", "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", {
    Browser: "Firefox 133.0",
    Engine: "Gecko 133.0",
    System: "Linux",
  }),
  reads("Android phone", `Mozilla/5.0 (Linux; Android 13; SM-S918B) ${WEBKIT} Chrome/120.0.6099.43 Mobile Safari/537.36`, {
    Browser: "Chrome 120.0.6099.43",
    System: "Android 13",
    Device: "Phone",
    Model: "SM-S918B",
  }),
  reads("Internet Explorer 11", "Mozilla/5.0 (Windows NT 6.1; Trident/7.0; rv:11.0) like Gecko", {
    Browser: "Internet Explorer 11.0",
    Engine: "Trident 7.0",
    System: "Windows 7",
  }),
  reads("crawler", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", { "Bot or tool": "Googlebot 2.1", Device: undefined }),
  reads("curl", "curl/8.5.0", { "Bot or tool": "curl 8.5.0" }),
  { name: "words", inputs: { ua: "hello there" }, error: "invalid_input" },
  { name: "empty", inputs: { ua: "" }, error: "invalid_input" },
  reads("Claude", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)", {
    "Bot or tool": "Claude-User 1.0",
  }),
];
export default samples;
