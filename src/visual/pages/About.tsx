import Link from "next/link";
import { tools } from "@/bridge";
import { categories } from "@/visual/lib/categories";
import { Ready } from "@/visual/components/Ready";
import { SITE } from "@/visual/lib/site";

export function AboutPage() {
  return (
    <article className="prose">
      <Ready />
      <h1>One workshop for small jobs</h1>
      <p className="lead">
        TotumForge puts the tools you would otherwise search for, one site at a time, in one place that works the same way everywhere.
      </p>
      <p>
        There are {tools.length} tools in {categories.length} categories, and you do not need an account.
      </p>
      <h2>What we hold to</h2>
      <ul>
        <li>
          <b>Your files stay with you.</b> The work happens in your browser.
        </li>
        <li>
          <b>Say when the network is used.</b> A tool that sends anything out says so before it does.
        </li>
        <li>
          <b>No dead ends.</b> Results can be copied, downloaded or passed to another tool.
        </li>
        <li>
          <b>Yours to arrange.</b> The home page, looks, presets and pipelines.
        </li>
      </ul>
      <h2>Contact</h2>
      <p>
        Found a mistake or missing a tool? Write to <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
      </p>
      <p>
        See also the <Link href="/privacy">privacy page</Link>.
      </p>
    </article>
  );
}
