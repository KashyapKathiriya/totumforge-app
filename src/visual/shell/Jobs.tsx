"use client";
import { ListChecks, Pause, Play, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { getTool } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { busyBatches, stopBatch } from "@/visual/lib/batch";
import { queue } from "@/visual/lib/queue";
import { useAllSessions } from "@/visual/lib/sessions";
import { useStore } from "@/visual/lib/useStore";
import { Dialog } from "./Dialog";

/** A button in the top bar while batches run, so work on another tool's page can be followed and stopped. */
export function Jobs() {
  const jobs = busyBatches(useAllSessions());
  const paused = useStore(queue.paused);
  const [open, setOpen] = useState(false);
  if (!jobs.length) {
    // So that the next batch does not open the list by itself.
    if (open) setOpen(false);
    return null;
  }
  const done = jobs.reduce((sum, job) => sum + job.done, 0);
  const total = jobs.reduce((sum, job) => sum + job.total, 0);
  const label = `Job queue, ${done} of ${total} files done${paused ? ", paused" : ""}`;
  return (
    <>
      <Button variant="ghost" icon={ListChecks} className="jobs-button num" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span>
          {done}/{total}
        </span>
      </Button>
      {open && (
        <Dialog className="shortcuts jobs" aria-label="Job queue" onClose={() => setOpen(false)}>
          <header>
            <h2>Job queue</h2>
            <Button icon={paused ? Play : Pause} onClick={() => queue.paused.set(!paused)}>
              {paused ? "Resume" : "Pause"}
            </Button>
            <IconButton icon={X} label="Close" onClick={() => setOpen(false)} />
          </header>
          <p className="caption">{paused ? "Paused. Files already being worked on still finish." : "Finished files stay in their tool."}</p>
          <ul>
            {jobs.map((job) => (
              <li key={job.slug}>
                <Link href={`/tools/${job.slug}`} onClick={() => setOpen(false)}>
                  {getTool(job.slug)!.name}
                </Link>
                <span className="caption num">
                  {job.done} of {job.total}
                </span>
                <Button aria-label={`Cancel ${getTool(job.slug)!.name}`} onClick={() => stopBatch(job.slug)}>
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
}
