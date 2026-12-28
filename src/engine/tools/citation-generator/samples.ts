import type { Sample } from "../../core/contract";

const samples: Sample[] = [
  { name: "an APA book", expect: "Doe, J. Q., & Smith, J. (2024). The workshop bench. Oak Press." },
  { name: "an MLA book", options: { style: "mla" }, expect: "Doe, Jane Q., and John Smith. The workshop bench. Oak Press, 2024." },
  {
    name: "an APA web page with no author",
    options: { kind: "web", authors: "", source: "Wood Weekly", date: "2024-03-15", url: "https://example.com/oil" },
    expect: "The workshop bench. (2024, March 15). Wood Weekly. https://example.com/oil",
  },
  {
    name: "an MLA web page with three authors",
    options: { style: "mla", kind: "web", authors: "Ada Lee; Bo Kim; Cy Roe", date: "2024-09-05", url: "https://example.com/oil" },
    expect: 'Lee, Ada, et al. "The workshop bench." Oak Press, 5 Sept. 2024, example.com/oil.',
  },
  { name: "a date it cannot read", options: { date: "next week" }, error: "invalid_input" },
];
export default samples;
