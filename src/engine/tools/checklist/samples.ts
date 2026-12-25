import type { Sample } from "../../core/contract";

const samples: Sample[] = [
  { name: "makes a Markdown list", inputs: { list: "Sand\n[x] Cut\n* Oil" }, expect: "- [ ] Sand\n- [x] Cut\n- [ ] Oil" },
  { name: "open tasks first", inputs: { list: "- [x] a\n- [ ] b" }, options: { order: "open" }, expect: "- [ ] b\n- [x] a" },
  {
    name: "steps move with their task",
    inputs: { list: "- Wood\n  - Oak\n  - Ash\n- Glue" },
    options: { order: "az" },
    expect: "- [ ] Glue\n- [ ] Wood\n  - [ ] Ash\n  - [ ] Oak",
  },
  {
    name: "clears ticks to use it again",
    inputs: { list: "## Before\n- [x] Unplug\n## After\n☑ Sweep" },
    options: { ticks: "clear" },
    expect: "## Before\n- [ ] Unplug\n\n## After\n- [ ] Sweep",
  },
  { name: "plain boxes", inputs: { list: "1. one\n2) [X] two" }, options: { style: "boxes" }, expect: "☐ one\n☑ two" },
  { name: "needs a task", inputs: { list: "\n## Empty\n" }, error: "invalid_input" },
  { name: "caps a huge list", inputs: { list: "a\n".repeat(150_000) }, error: "too_large" },
];
export default samples;
