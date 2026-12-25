import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "html-to-jsx",
  ref: "DEV-34",
  name: "HTML to JSX",
  description: "Turn HTML and SVG into React markup",
  category: "developer",
  aliases: ["jsx", "react", "svg to jsx", "html to react", "classname"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "html",
      kind: "text",
      label: "HTML or SVG",
      placeholder: '<div class="card">…</div>',
      sample:
        '<form class="signup" style="max-width: 320px; margin-top: 8px">\n  <label for="email">Email</label>\n  <input id="email" type="email" maxlength="80" required>\n  <!-- icon -->\n  <svg viewbox="0 0 24 24"><path d="M5 12h14" stroke-width="2" stroke-linecap="round"/></svg>\n  <button type="submit">Join <b>now</b></button>\n</form>',
      format: "code",
    },
  ],
  options: [{ id: "component", type: "switch", label: "Wrap in a component", default: false }],
});
