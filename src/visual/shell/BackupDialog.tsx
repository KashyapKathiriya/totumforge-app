"use client";
import { Download } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { currentBackup, packBackup } from "@/visual/lib/backup";
import { downloadFile } from "@/visual/lib/output";
import { Dialog } from "./Dialog";

/** Asks whether to seal the backup, then makes it and downloads it. */
export function BackupDialog({ onClose, onDone }: { onClose: () => void; onDone?: () => void }) {
  const [first, setFirst] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const make = async (event: FormEvent) => {
    event.preventDefault();
    if (first && first.length < 8) return setError("Use at least 8 characters, or leave both empty.");
    if (first !== again) return setError("The two passphrases are not the same.");
    setBusy(true);
    setError("");
    try {
      const name = `totumforge-${new Date().toISOString().slice(0, 10)}.totum`;
      downloadFile({ name, blob: await packBackup(await currentBackup(), first), type: "application/octet-stream" });
      onDone?.();
      onClose();
    } catch {
      setError("The backup could not be made.");
      setBusy(false);
    }
  };

  return (
    <Dialog className="shortcuts import" aria-label="Back up" onClose={onClose}>
      <form onSubmit={(event) => void make(event)}>
        <header>
          <h2>Back up everything</h2>
        </header>
        <p className="caption">Settings, files, documents and team boards, in one .totum file.</p>
        <label className="caption">
          Passphrase, if you want it encrypted
          <Input type="password" autoComplete="new-password" value={first} onChange={(e) => setFirst(e.target.value)} />
        </label>
        <label className="caption">
          The same passphrase again
          <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <p className="caption">
          A lost passphrase cannot be recovered, by anyone. Without one, anybody with the file can read it, and the links of shared documents are left out.
        </p>
        <p className="caption danger" role="alert">
          {error}
        </p>
        <div className="row">
          <Button type="submit" variant="default" icon={Download} disabled={busy}>
            {busy ? "Making the backup" : "Download backup"}
          </Button>
          <Button onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
