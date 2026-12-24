"use client";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Button } from "@/visual/components/controls";
import { ColorSets, LookControl } from "@/visual/components/LookControls";
import { Silk } from "@/visual/components/Silk";
import { jobs } from "@/visual/lib/categories";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { DEFAULT_PREFS, prefs as prefsStore } from "@/visual/lib/prefs";
import { customizeOpen } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { Logo } from "@/visual/shell/Logo";
import { Band } from "./Band";
import { Bench } from "./Bench";

export function Home() {
  useEarlyInput();
  const prefs = useStore(prefsStore, DEFAULT_PREFS);
  return (
    <div className="home">
      <section className="hero">
        <Silk kind="ribbon" startAt={9} />
        <h1>
          Small jobs, finished fast. <span>Paste, drop or type, and the result is ready before you look for a tool.</span>
        </h1>
        <Bench />
      </section>
      {jobs.map((job, i) => (
        <Band key={job.id} job={job} startAt={30 + i * 23} />
      ))}
      <section className="yours" id="yours" aria-labelledby="yours-title">
        <h2 id="yours-title">
          Make it yours. <span>Every change applies to the whole site and stays on this device.</span>
        </h2>
        <ColorSets accent={prefs.accent} />
        <LookControl name="theme" prefs={prefs} />
        <LookControl name="font" prefs={prefs} />
        <LookControl name="size" prefs={prefs} />
        <LookControl name="radius" prefs={prefs} />
        <Button icon={SlidersHorizontal} onClick={() => customizeOpen.set(true)}>
          All settings
        </Button>
      </section>
      <footer className="site-foot">
        <Link className="logo" href="/">
          <Logo />
          <span>TotumForge</span>
        </Link>
        <p>Your files and text stay on this device.</p>
      </footer>
    </div>
  );
}
