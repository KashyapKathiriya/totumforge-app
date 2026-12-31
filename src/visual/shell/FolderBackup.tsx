"use client";
import { FolderSync } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { Switch } from "@/visual/components/ui/switch";
import { backUpNow, canUseFolder, chooseFolder, folderState, resumeFolder, stopFolder } from "@/visual/lib/autoBackup";

const useFolder = () => useSyncExternalStore(folderState.subscribe, folderState.get, folderState.get);

/** The settings for backing up to a folder. */
export function FolderBackup() {
  const state = useFolder();
  const [able, setAble] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void Promise.resolve().then(() => setAble(canUseFolder()));
  }, []);
  if (!able) return <p className="caption">Backing up to a folder by itself needs Chrome or Edge. Here, export a file now and then.</p>;
  const choose = async () => {
    setError("");
    if (passphrase && passphrase.length < 8) return setError("Use at least 8 characters, or leave it empty.");
    try {
      await chooseFolder({ mirror, passphrase });
      setPassphrase("");
    } catch (problem) {
      if ((problem as Error).name !== "AbortError") setError("That folder could not be used.");
    }
  };
  return (
    <section className="folder-backup" aria-label="Backup folder">
      <h3>Backup folder</h3>
      {state.status === "off" ? (
        <>
          <p className="caption">After changes, a new backup is written to a folder you pick. The last 10 are kept.</p>
          <label className="row caption">
            <Switch checked={mirror} onCheckedChange={setMirror} />
            Also keep copies as Word, Excel, PowerPoint and SVG files. Edits made to them are not read back.
          </label>
          <label className="caption">
            Passphrase, if you want the backups encrypted
            <Input type="password" autoComplete="new-password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
          </label>
          <Button icon={FolderSync} onClick={() => void choose()}>
            Choose a folder
          </Button>
        </>
      ) : (
        <>
          <p className="caption" role="status">
            {state.status === "paused" ? "Paused until you allow the folder again. " : state.status === "failed" ? "The last backup could not be written. " : ""}
            Backing up to “{state.folder}”{state.sealed ? ", encrypted" : ""}
            {state.mirror ? ", with file copies" : ""}. {state.at ? `Last written ${new Date(state.at).toLocaleString()}.` : ""}
          </p>
          <div className="row">
            <Button onClick={() => void (state.status === "paused" ? resumeFolder() : backUpNow())}>{state.status === "paused" ? "Resume" : "Back up now"}</Button>
            <Button variant="ghost" onClick={() => void stopFolder()}>
              Stop
            </Button>
          </div>
        </>
      )}
      <p className="caption danger" role="alert">
        {error}
      </p>
    </section>
  );
}
