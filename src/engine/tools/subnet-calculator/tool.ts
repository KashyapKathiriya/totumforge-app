import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "subnet-calculator",
  ref: "DEV-26",
  name: "Subnet calculator",
  description: "Work out IPv4 and IPv6 blocks and ranges",
  category: "developer",
  aliases: ["cidr", "ip calculator", "netmask", "ipv4", "ipv6", "ip range"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "address", kind: "text", field: "text", label: "Block or range", placeholder: "192.168.1.0/24", sample: "192.168.10.0/24" },
    {
      id: "check",
      kind: "text",
      label: "Is it inside?",
      placeholder: "Addresses to check, one on each line (optional)",
      sample: "192.168.10.42\n192.168.11.1",
      format: "code",
      optional: true,
    },
  ],
  options: [{ id: "split", type: "text", label: "Split into /", default: "", placeholder: "26", mono: true }],
});
