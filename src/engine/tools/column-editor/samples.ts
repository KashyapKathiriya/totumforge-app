import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, text: string, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { text }, options, expect });
const parts = "part,qty,price\nchisel,2,12.50\nclamp,10,8.00";

const samples: Sample[] = [
  gives("align with numbers on the right", parts, "part    qty  price\nchisel    2  12.50\nclamp    10   8.00"),
  gives("move columns", parts, "qty,part\n2,chisel\n10,clamp", { columns: "2,1", output: "same" }),
  gives("cut a column", parts, "part,price\nchisel,12.50\nclamp,8.00", { columns: "2", keep: "cut", output: "same" }),
  gives("to tabs", parts, "part\tqty\nchisel\t2\nclamp\t10", { columns: "1-2", output: "tab" }),
  gives("fixed widths", "AB12oak  7\nCD34ash 12", "AB,12,oak,7\nCD,34,ash,12", { split: "fixed", widths: "2,2,4", output: "comma" }),
  gives("spaces", "a    bb c\nddd e    f", "c,a\nf,ddd", { columns: "3,1", output: "comma" }),
  gives("quotes kept", 'a,"x, y"\nb,z', '"x, y",a\nz,b', { columns: "2,1", output: "same" }),
  gives("center and short rows", "abcde|1\nb", "abcde  1\n  b", { align: "center", split: "pipe" }),
  { name: "no such column", inputs: { text: parts }, options: { columns: "4" }, error: "invalid_input" },
  { name: "bad widths", inputs: { text: parts }, options: { split: "fixed", widths: "x" }, error: "invalid_input" },
  { name: "empty", inputs: { text: "  " }, error: "invalid_input" },
];
export default samples;
