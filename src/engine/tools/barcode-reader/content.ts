import type { RecordRow } from "../../core/contract";

const KINDS: [RegExp, string][] = [
  [/^https?:\/\//i, "Web address"],
  [/^WIFI:/i, "Wi-Fi network"],
  [/^BEGIN:VCARD|^MECARD:/i, "Contact"],
  [/^BEGIN:(VCALENDAR|VEVENT)/i, "Calendar event"],
  [/^mailto:/i, "Email"],
  [/^(tel|sms|smsto):/i, "Phone"],
  [/^geo:/i, "Location"],
  [/^upi:\/\//i, "UPI payment"],
  [/^otpauth:\/\//i, "Sign-in secret for an authenticator"],
  [/^(javascript|data|file):/i, "Code or file address"],
];

/** Says what a code holds, and what to check before opening it. */
export function describeContent(text: string): RecordRow[] {
  const kind = KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? (/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? "App link" : "Text");
  const rows: RecordRow[] = [
    { label: "Holds", value: kind },
    { label: "Content", value: text },
  ];
  const warn = (label: string, value: string) => rows.push({ label, value, tone: "bad" });
  if (kind === "Web address") {
    let url: URL;
    try {
      url = new URL(text);
    } catch {
      warn("Check", "This address is not written correctly.");
      return rows;
    }
    rows.push({ label: "Opens the site", value: url.hostname });
    if (url.protocol === "http:") warn("Check", "Not encrypted (http).");
    if (url.username || url.password) warn("Check", `The part before @ is not the site. It goes to ${url.hostname}.`);
    if (url.hostname.split(".").some((label) => label.startsWith("xn--"))) warn("Check", "The name uses letters that can imitate other letters.");
  }
  if (kind === "UPI payment") warn("Check", "Paying sends money. Check the name and amount in your payment app.");
  if (kind === "Code or file address") warn("Check", "Do not open this. It can run code or read files.");
  if (kind === "Sign-in secret for an authenticator") warn("Check", "Anyone with this text can make your sign-in codes.");
  return rows;
}
