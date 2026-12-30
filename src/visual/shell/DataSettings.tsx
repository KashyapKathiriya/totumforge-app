"use client";
import { Download, FileUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { applyBackup, currentBackup, describeBackup, MAX_BACKUP_BYTES, readBackup, writeBackup, type Backup } from "@/visual/lib/backup";
import { chooseFiles, downloadText } from "@/visual/lib/output";
import { Dialog } from "./Dialog";

const exportEverything = async () => downloadText(writeBackup(await currentBackup()), `totumforge-${new Date().toISOString().slice(0, 10)}.json`);

/** Moves everything saved to another browser and back, as one file. */
export function DataSettings() {
  const [found, setFound] = useState<Backup | null>(null);
  const [error, setError] = useState("");

  const choose = () =>
    chooseFiles({ accept: "application/json,.json" }, ([file]) => {
      setError("");
      if (file.blob.size > MAX_BACKUP_BYTES) return setError("This file is too large to be a TotumForge export.");
      file.blob.text().then(
        (text) => {
          try {
            setFound(readBackup(text));
          } catch (problem) {
            setError((problem as Error).message);
          }
        },
        () => setError("The file could not be read."),
      );
    });
  const replace = async () => {
    try {
      await applyBackup(found!);
      location.reload();
    } catch (problem) {
      setFound(null);
      setError((problem as Error).message);
    }
  };

  return (
    <>
      <Button icon={Download} onClick={exportEverything}>
        Export everything
      </Button>
      <Button icon={FileUp} onClick={choose}>
        Import from a file
      </Button>
      <p className="caption">Documents and team whiteboards are not in this file. Download those from their editors.</p>
      <p className="caption danger" role="alert">
        {error}
      </p>
      {found && (
        <Dialog className="shortcuts import" aria-label="Import" onClose={() => setFound(null)}>
          <header>
            <h2>Replace what is saved here?</h2>
          </header>
          <p className="caption">These are replaced by what the file holds. The rest stays.</p>
          <ul>
            {describeBackup(found).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="row">
            <Button variant="default" onClick={replace}>
              Replace
            </Button>
            <Button autoFocus onClick={() => setFound(null)}>
              Cancel
            </Button>
            <Button variant="ghost" icon={Download} onClick={exportEverything}>
              Export current first
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
