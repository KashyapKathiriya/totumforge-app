"use client";
import { FolderSync } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { backUpNow, FLAG, folderState, resumeFolder, watch } from "@/visual/lib/autoBackup";

// Kept apart from the settings for it, so that every page carries only this.
/** Starts the watching wherever a folder was chosen. It draws only when something needs a click. */
export function BackupWatcher() {
  const { status } = useSyncExternalStore(folderState.subscribe, folderState.get, folderState.get);
  useEffect(() => {
    if (localStorage.getItem(FLAG)) watch();
  }, []);
  if (status !== "paused" && status !== "failed") return null;
  return (
    <button type="button" className="backup-paused" onClick={() => void (status === "paused" ? resumeFolder() : backUpNow())}>
      <FolderSync aria-hidden />
      {status === "paused" ? "Backup paused, click to resume" : "Backup failed, click to try again"}
    </button>
  );
}
