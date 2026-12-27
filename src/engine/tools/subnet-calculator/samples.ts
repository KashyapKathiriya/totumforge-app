import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (address: string, rows: Record<string, string | undefined>, options: OptionValues = {}, check = ""): Sample => ({
  name: `${address} ${check.replace(/\n/g, " ")}`,
  inputs: { address, check },
  options,
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  reads("192.168.1.77/26", {
    Block: "192.168.1.64/26",
    Netmask: "255.255.255.192",
    "Broadcast address": "192.168.1.127",
    "First host": "192.168.1.65",
    "Usable hosts": "62",
    Type: "Private (RFC 1918)",
  }),
  reads("10.0.0.0 255.255.255.254", { Block: "10.0.0.0/31", "Usable hosts": "2", "Broadcast address": undefined }),
  reads("10.0.0.0/23", { "Split into /24": "10.0.0.0/24\n10.0.1.0/24" }, { split: "24" }),
  reads("2001:DB8:0:0:1:0:0:1/64", {
    Block: "2001:db8::/64",
    "Address shortened": "2001:db8::1:0:0:1",
    "Total addresses": "2^64 (18,446,744,073,709,551,616)",
    Type: "Documentation",
  }),
  reads("10.0.0.5 - 10.0.0.20", { "CIDR blocks": "10.0.0.5/32\n10.0.0.6/31\n10.0.0.8/29\n10.0.0.16/30\n10.0.0.20/32", Addresses: "16" }),
  reads("10.1.0.0/16", { "10.1.200.3": "Inside", "10.2.0.1": "Outside", "::1": "Outside" }, {}, "10.1.200.3\n10.2.0.1\n::1"),
  reads("::ffff:192.0.2.1", { "Address shortened": "::ffff:192.0.2.1", Type: "IPv4-mapped" }),
  { name: "bad address", inputs: { address: "300.1.1.1/24" }, error: "invalid_input" },
  { name: "bad mask", inputs: { address: "10.0.0.0/255.0.255.0" }, error: "invalid_input" },
  { name: "bad split", inputs: { address: "10.0.0.0/24" }, options: { split: "8" }, error: "invalid_input" },
  reads("0.0.0.0/0", { Type: "Mixed: holds special ranges" }),
  reads("8.0.0.0/5", { Type: "Mixed: holds special ranges" }),
  reads("8.8.8.0/24", { Type: "Public" }),
  reads("192.0.0.1", { Type: "Protocol assignments" }),
];
export default samples;
