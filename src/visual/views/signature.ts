/** An email signature as the plain, inline-styled HTML that mail programs keep. */
export interface Signature {
  name: string;
  role: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  template: "stacked" | "bar" | "line";
  color: string;
}

export const EXAMPLE: Signature = {
  name: "Asha Rao",
  role: "Lead joiner",
  company: "Example Workshop",
  email: "asha@example.com",
  phone: "+91 98765 43210",
  website: "example.com",
  address: "12 Example Road, Pune",
  template: "bar",
  color: "#1a5f7a",
};

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text: string) => text.trim().replace(/[&<>"]/g, (c) => ENTITIES[c]);

/** Only web addresses become links, so nothing else can hide behind the text. */
const webAddress = (text: string) => (/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);

/** With "dark", the dark greys are swapped for light ones, as mail apps in dark mode tend to do. */
export function signatureHtml(s: Signature, dark = false): string {
  const [ink, grey] = dark ? ["#eeeeee", "#b5b5b5"] : ["#222222", "#666666"];
  const color = /^#[\da-f]{6}$/i.test(s.color) ? s.color : EXAMPLE.color;
  const link = (href: string, text: string) => `<a href="${escape(href)}" style="color:${color};text-decoration:none">${escape(text)}</a>`;
  const name = s.name.trim() ? `<strong style="font-size:16px;color:${ink}">${escape(s.name)}</strong>` : "";
  const role = [s.role, s.company].map(escape).filter(Boolean).join(", ");
  const contacts = [
    s.phone.trim() && link(`tel:${s.phone.replace(/[^\d+]/g, "")}`, s.phone),
    s.email.trim() && link(`mailto:${s.email.trim()}`, s.email),
    s.website.trim() && link(webAddress(s.website), s.website),
  ].filter(Boolean) as string[];
  const address = escape(s.address);
  const open = `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:${grey}"><tr>`;

  if (s.template === "line") {
    const first = [name, role, ...contacts, address].filter(Boolean).join(` <span style="color:${color}">|</span> `);
    return `${open}<td style="color:${grey}">${first}</td></tr></table>`;
  }
  const lines = [name, role, contacts.join(" &nbsp;·&nbsp; "), address].filter(Boolean).join("<br>");
  const style = s.template === "bar" ? `border-left:3px solid ${color};padding-left:12px;` : "";
  return `${open}<td style="${style}color:${grey}">${lines}</td></tr></table>`;
}

export const signatureText = (s: Signature) =>
  [s.name, [s.role, s.company].filter((part) => part.trim()).join(", "), s.phone, s.email, s.website, s.address]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
