import { ToolError, type InputValues, type OptionValues } from "../../core/contract";

/** Puts a backslash before characters that have a meaning in these formats. */
const escape = (text: string, special: RegExp) => text.replace(/\r\n?/g, "\n").replace(special, "\\$&").replace(/\n/g, "\\n");
const forCard = (text: string) => escape(text, /[\\;,]/g);
const forWifi = (text: string) => escape(text, /[\\;,":]/g);

/** "2027-01-16T10:00" as calendars write it. Without a zone it means the time on the spot. */
const calendarTime = (value: string) => `${value.replace(/[-:]/g, "").slice(0, 13).padEnd(15, "0")}`;
const lines = (...parts: (string | false)[]) => parts.filter(Boolean).join("\r\n");

/** The text that goes into the code. */
export function contentFor(inputs: InputValues, options: OptionValues): string {
  const get = (id: string) => (typeof inputs[id] === "string" ? inputs[id].trim() : "");
  const need = (id: string, what: string) => {
    if (!get(id)) throw new ToolError("invalid_input", `The code needs ${what}.`, { fix: "Fill it in, and the code appears." });
    return get(id);
  };
  switch (options.kind) {
    case "wifi": {
      const network = need("network", "the name of the network");
      // Spaces in a password count, so it is taken as it was typed.
      const password = String(inputs.password ?? "");
      return `WIFI:T:${password ? "WPA" : "nopass"};S:${forWifi(network)};${password ? `P:${forWifi(password)};` : ""}${options.hidden ? "H:true;" : ""};`;
    }
    case "contact": {
      const name = need("name", "a name");
      const [last, first] = [name.split(/\s+/).at(-1)!, name.split(/\s+/).slice(0, -1).join(" ")];
      return lines(
        "BEGIN:VCARD",
        "VERSION:3.0",
        first ? `N:${forCard(last)};${forCard(first)}` : `N:;${forCard(last)}`,
        `FN:${forCard(name)}`,
        get("company") && `ORG:${forCard(get("company"))}`,
        get("phone") && `TEL:${forCard(get("phone"))}`,
        get("email") && `EMAIL:${forCard(get("email"))}`,
        get("website") && `URL:${get("website").replace(/\s/g, "%20")}`,
        "END:VCARD",
      );
    }
    case "event": {
      const [title, start] = [need("title", "a title"), need("start", "a start time")];
      const end = get("end");
      if (end && end < start) throw new ToolError("invalid_input", "The event ends before it starts.", { fix: "Change one of the times." });
      return lines(
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "BEGIN:VEVENT",
        `SUMMARY:${forCard(title)}`,
        `DTSTART:${calendarTime(start)}`,
        end && `DTEND:${calendarTime(end)}`,
        get("place") && `LOCATION:${forCard(get("place"))}`,
        "END:VEVENT",
        "END:VCALENDAR",
      );
    }
    default:
      return need("text", "some text or a link");
  }
}
