import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";

type Rule = [name: string, pattern: RegExp];

const BOTS: Rule[] = [
  ["Googlebot", /Googlebot(?:-\w+)?(?:\/([\d.]+))?/],
  ["Bingbot", /bingbot\/([\d.]+)/i],
  ["DuckDuckBot", /DuckDuckBot(?:-\w+)?\/([\d.]+)/],
  ["YandexBot", /Yandex\w*Bot\/([\d.]+)/],
  ["Baiduspider", /Baiduspider(?:\/([\d.]+))?/],
  ["Applebot", /Applebot\/([\d.]+)/],
  ["GPTBot", /GPTBot\/([\d.]+)/],
  ["ClaudeBot", /ClaudeBot\/([\d.]+)/],
  ["OAI-SearchBot", /OAI-SearchBot\/([\d.]+)/],
  ["ChatGPT-User", /ChatGPT-User\/([\d.]+)/],
  ["Claude-User", /Claude-User\/([\d.]+)/],
  ["PerplexityBot", /PerplexityBot\/([\d.]+)/],
  ["Facebook link preview", /facebookexternalhit\/([\d.]+)/],
  ["Twitterbot", /Twitterbot\/([\d.]+)/],
  ["Slackbot", /Slackbot[\w-]*(?: ([\d.]+))?/],
  ["AhrefsBot", /AhrefsBot\/([\d.]+)/],
  ["curl", /^curl\/([\d.]+)/],
  ["Wget", /^Wget\/([\d.]+)/i],
  ["Postman", /PostmanRuntime\/([\d.]+)/],
  ["Python Requests", /python-requests\/([\d.]+)/],
  ["Go HTTP client", /Go-http-client\/([\d.]+)/],
  ["OkHttp", /okhttp\/([\d.]+)/],
  ["Another bot", /(?<!cu)bot\b|crawler|spider/i],
];

// The order matters: most browsers also name Chrome or Safari.
const BROWSERS: Rule[] = [
  ["Edge", /(?:Edg|EdgA|EdgiOS|Edge)\/([\d.]+)/],
  ["Opera", /(?:OPR|OPiOS|OPT)\/([\d.]+)/],
  ["Opera", /Opera(?:.*Version)?[ /]([\d.]+)/],
  ["Samsung Internet", /SamsungBrowser\/([\d.]+)/],
  ["UC Browser", /UCBrowser\/([\d.]+)/],
  ["Yandex Browser", /YaBrowser\/([\d.]+)/],
  ["Vivaldi", /Vivaldi\/([\d.]+)/],
  ["Silk", /Silk\/([\d.]+)/],
  ["Instagram in-app browser", /Instagram ([\d.]+)/],
  ["Facebook in-app browser", /FB(?:AN|AV|_IAB)(?:\/([\d.]+))?/],
  ["Electron app", /Electron\/([\d.]+)/],
  ["Firefox for iOS", /FxiOS\/([\d.]+)/],
  ["Firefox", /Firefox\/([\d.]+)/],
  ["Chrome for iOS", /CriOS\/([\d.]+)/],
  ["Headless Chrome", /HeadlessChrome\/([\d.]+)/],
  ["Android WebView", /; wv\).*Chrome\/([\d.]+)/],
  ["Chromium", /Chromium\/([\d.]+)/],
  ["Chrome", /Chrome\/([\d.]+)/],
  ["Safari", /Version\/([\d.]+).*Safari\//],
  ["Internet Explorer", /MSIE ([\d.]+)/],
  ["Internet Explorer", /Trident\/.*rv:([\d.]+)/],
];

const match = (rules: Rule[], text: string) => {
  for (const [name, pattern] of rules) {
    const found = pattern.exec(text);
    if (found) return { name, version: found[1] ?? "" };
  }
  return null;
};
const named = (name: string, version: string) => (version ? `${name} ${version}` : name);
const dotted = (version: string) => version.replace(/_/g, ".");

const WINDOWS: Record<string, string> = { "10.0": "10 or 11", "6.3": "8.1", "6.2": "8", "6.1": "7", "6.0": "Vista", "5.2": "XP x64", "5.1": "XP" };

function system(ua: string): { value: string; note?: string } | null {
  let m;
  if ((m = /Windows Phone(?: OS)? ([\d.]+)/.exec(ua))) return { value: `Windows Phone ${m[1]}` };
  if ((m = /Windows NT ([\d.]+)/.exec(ua)))
    return { value: `Windows ${WINDOWS[m[1]] ?? `NT ${m[1]}`}`, note: m[1] === "10.0" ? "Both send NT 10.0" : undefined };
  if ((m = /(?:iPhone|CPU(?: iPhone)?) OS (\d+(?:_\d+)*)/.exec(ua))) {
    const version = dotted(m[1]);
    const system = /iPad/.test(ua) ? "iPadOS" : "iOS";
    return { value: `${system} ${version}`, note: /^18\.[67]/.test(version) ? "Newer versions may report this" : undefined };
  }
  if ((m = /Mac OS X (\d+(?:[._]\d+)*)/.exec(ua)))
    return { value: `macOS ${dotted(m[1])}`, note: /^10[._]15/.test(m[1]) ? "Frozen: may be newer" : undefined };
  if ((m = /Android(?: ([\d.]+))?/.exec(ua)))
    return { value: named("Android", m[1] ?? ""), note: /Android 10; K\)/.test(ua) ? "Frozen: real version hidden" : undefined };
  if ((m = /CrOS \w+ ([\d.]+)/.exec(ua))) return { value: `ChromeOS ${m[1]}` };
  if ((m = /(FreeBSD|OpenBSD|NetBSD)/.exec(ua))) return { value: m[1] };
  if (/Ubuntu/.test(ua)) return { value: "Linux (Ubuntu)" };
  if (/Fedora/.test(ua)) return { value: "Linux (Fedora)" };
  if (/Linux|X11/.test(ua)) return { value: "Linux" };
  return null;
}

function engine(ua: string): string {
  let m;
  if (/iPhone|iPad|iPod/.test(ua) && /AppleWebKit\//.test(ua)) return named("WebKit", /AppleWebKit\/([\d.]+)/.exec(ua)![1]);
  if ((m = /Edge\/([\d.]+)/.exec(ua))) return `EdgeHTML ${m[1]}`;
  if ((m = /Presto\/([\d.]+)/.exec(ua))) return `Presto ${m[1]}`;
  if ((m = /Trident\/([\d.]+)/.exec(ua))) return `Trident ${m[1]}`;
  if (/MSIE /.test(ua)) return "Trident";
  if ((m = /(?:Chrome|Chromium)\/([\d.]+)/.exec(ua))) return `Blink ${m[1]}`;
  if ((m = /rv:([\d.]+)\) Gecko\//.exec(ua))) return `Gecko ${m[1]}`;
  if ((m = /AppleWebKit\/([\d.]+)/.exec(ua))) return `WebKit ${m[1]}`;
  return "";
}

function device(ua: string): { type: string; model: string } {
  const console = /PlayStation \w+|Xbox(?: One| Series \w)?|Nintendo \w+/.exec(ua)?.[0];
  if (console) return { type: "Game console", model: console };
  if (/SmartTV|SMART-TV|HbbTV|AppleTV|CrKey|GoogleTV|BRAVIA|Web0S|Tizen.*TV/i.test(ua)) return { type: "TV", model: "" };
  if (/iPad/.test(ua)) return { type: "Tablet", model: "Apple iPad" };
  if (/iPod/.test(ua)) return { type: "Phone", model: "Apple iPod" };
  if (/iPhone/.test(ua)) return { type: "Phone", model: "Apple iPhone" };
  if (/Android/.test(ua)) {
    // The model sits after the version. Chrome now sends "K" in its place.
    const model = /Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build\/[^;)]*)?[;)]/i.exec(ua)?.[1] ?? "";
    const real = /^(K|wv|Mobile|Tablet|rv:.*)$/.test(model) ? "" : model;
    return { type: /Mobile/.test(ua) ? "Phone" : "Tablet", model: real };
  }
  if (/Mobi|Windows Phone/.test(ua)) return { type: "Phone", model: "" };
  if (/Macintosh/.test(ua)) return { type: "Desktop", model: "Apple Mac" };
  if (/Windows NT|X11|CrOS/.test(ua)) return { type: "Desktop", model: "" };
  return { type: "", model: "" };
}

function processor(ua: string): string {
  if (/aarch64|arm64/i.test(ua)) return "ARM 64-bit";
  if (/armv\d|\bARM\b/.test(ua)) return "ARM";
  if (/x86_64|Win64; x64|WOW64|amd64|\bx64\b/i.test(ua)) return "x86 64-bit";
  if (/i[3-6]86/.test(ua)) return "x86 32-bit";
  return "";
}

export const run: RunTool = (inputs) => {
  const ua = String(inputs.ua ?? "")
    .trim()
    .replace(/^user-agent:\s*/i, "");
  const fix = "Paste the whole string, such as one starting with Mozilla/5.0.";
  if (!ua) throw new ToolError("invalid_input", "There is no user-agent string.", { fix });
  if (ua.length > 4000) throw new ToolError("too_large", "This is too long for a user-agent string.", { fix: "Paste one string, not a log file." });

  const bot = match(BOTS, ua);
  const browser = match(BROWSERS, ua);
  const os = system(ua);
  const made = engine(ua);
  if (!bot && !browser && !os && !made) throw new ToolError("invalid_input", "This does not look like a user-agent string.", { fix });

  const rows: RecordRow[] = [];
  const add = (label: string, value: string, note?: string) => {
    if (value) rows.push({ label, value, note });
  };
  if (bot) add("Bot or tool", named(bot.name, bot.version));
  if (browser)
    add(
      bot ? "Claims to be" : "Browser",
      named(browser.name, browser.version),
      /\.0\.0\.0$/.test(browser.version) ? "Only the major number is real" : undefined,
    );
  add("Engine", made);
  if (os) add("System", os.value, os.note);
  const { type, model } = device(ua);
  add("Device", bot ? "" : type, /Macintosh/.test(ua) ? "An iPad can send this too" : undefined);
  add("Model", bot ? "" : model);
  add("Processor", processor(ua), /Intel Mac OS X/.test(ua) ? "Apple chips report this too" : undefined);
  return { kind: "record", rows, facts: [count(rows.length, "detail"), "A browser can send any string"] };
};
