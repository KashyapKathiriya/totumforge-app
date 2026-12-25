import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, text: string, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { text }, options, expect });

const samples: Sample[] = [
  gives("same value, same number", "a@x.io b@x.io a@x.io", "[EMAIL 1] [EMAIL 2] [EMAIL 1]"),
  gives("card with a good checksum", "Card 4111 1111 1111 1111.", "Card [CARD 1]."),
  gives("not a card", "Order 4111111111111112", "Order 4111111111111112"),
  gives("phones but not dates", "Call +44 20 7946 0958 on 2026-12-25 or (020) 7946-0000", "Call [PHONE 1] on 2026-12-25 or [PHONE 2]"),
  gives(
    "tokens keep their name",
    "api_key=abcd1234efgh Authorization: Bearer abcdef123456789",
    "api_key=[SECRET 1] Authorization: Bearer [SECRET 2]",
  ),
  gives("IP and IBAN", "10.0.0.1 ::1 2001:db8::ff GB82 WEST 1234 5698 7654 32 at 12:30:00", "[IP 1] ::1 [IP 2] [IBAN 1] at 12:30:00"),
  gives("keeps reviewed values", "a@x.io b@x.io", "a@x.io [EMAIL 1]", { keep: "a@x.io" }),
  gives("own words and blocks", "Meet Dana at dawn", "Meet ████ at dawn", { words: "dana", style: "blocks" }),
  gives("a type turned off", "a@x.io", "a@x.io", { email: false }),
  gives("list to review", "hi\na@x.io", "[EMAIL 1]\tline 2\ta@x.io", { show: "list" }),
  { name: "empty", inputs: { text: " " }, error: "invalid_input" },
];
export default samples;
