"use client";
import { Download, FileUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { Switch } from "@/visual/components/ui/switch";
import { applyBackup, describeBackup, needsPassphrase, openBackupFile, type Backup } from "@/visual/lib/backup";
import { chooseFiles } from "@/visual/lib/output";
import { BackupDialog } from "./BackupDialog";
import { FolderBackup } from "./FolderBackup";
import { Dialog } from "./Dialog";

/** Moves everything saved to another browser and back, as one file. */
export function DataSettings() {
  const [found, setFound] = useState<Backup | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState<Blob | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [replaceFiles, setReplaceFiles] = useState(false);

  const read = async (file: Blob, words = "") => {
    setError("");
    setBusy(true);
    try {
      setFound(await openBackupFile(file, words));
      setLocked(null);
      setPassphrase("");
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  };
  const choose = () =>
    chooseFiles({ accept: ".totum,.json,application/json" }, async ([file]) => {
      setError("");
      if (await needsPassphrase(file.blob)) setLocked(file.blob);
      else await read(file.blob);
    });
  const replace = async () => {
    try {
      await applyBackup(found!, { replace: replaceFiles });
      location.reload();
    } catch (problem) {
      setFound(null);
      setError((problem as Error).message);
    }
  };

  return (
    <>
      <Button icon={Download} onClick={() => setSaving(true)}>
        Export everything
      </Button>
      <Button icon={FileUp} onClick={choose}>
        Import from a file
      </Button>
      <p className="caption danger" role="alert">
        {!locked && error}
      </p>
      <FolderBackup />
      {saving && <BackupDialog onClose={() => setSaving(false)} />}
      {locked && (
        <Dialog className="shortcuts import" aria-label="Encrypted backup" onClose={() => (setLocked(null), setPassphrase(""), setError(""))}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void read(locked, passphrase);
            }}
          >
            <header>
              <h2>This backup is encrypted</h2>
            </header>
            <label className="caption">
              Passphrase
              <Input type="password" autoFocus autoComplete="current-password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
            </label>
            <p className="caption danger" role="alert">
              {error}
            </p>
            <div className="row">
              <Button type="submit" variant="default" disabled={!passphrase || busy}>
                {busy ? "Opening" : "Open"}
              </Button>
              <Button onClick={() => (setLocked(null), setPassphrase(""), setError(""))}>Cancel</Button>
            </div>
          </form>
        </Dialog>
      )}
      {found && (
        <Dialog className="shortcuts import" aria-label="Import" onClose={() => setFound(null)}>
          <header>
            <h2>Restore this backup?</h2>
          </header>
          <p className="caption">Settings and what screens keep are replaced by what the file holds. Files and documents are added beside yours.</p>
          <ul>
            {describeBackup(found).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <label className="row caption">
            <Switch checked={replaceFiles} onCheckedChange={setReplaceFiles} />
            Replace files that are already here, instead of adding copies
          </label>
          <div className="row">
            <Button variant="default" onClick={replace}>
              Restore
            </Button>
            <Button autoFocus onClick={() => setFound(null)}>
              Cancel
            </Button>
            <Button variant="ghost" icon={Download} onClick={() => setSaving(true)}>
              Export current first
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
