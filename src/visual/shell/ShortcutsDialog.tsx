"use client";
import { X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { DEFAULT_KEYS, KEY_LABELS, keyProblem, readCombo, showKeys, type KeyAction } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, library, updateLibrary } from "@/visual/lib/library";
import { useStore } from "@/visual/lib/useStore";
import { shortcutsOpen } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { Dialog } from "./Dialog";

const HELP = "Select a shortcut, then press the new keys. Escape cancels.";

function ShortcutsContent() {
  const { keys } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const mac = useIsMac();
  const [recording, setRecording] = useState<KeyAction | null>(null);
  const [message, setMessage] = useState(HELP);

  const stop = () => {
    setRecording(null);
    setMessage(HELP);
  };
  const record = (event: KeyboardEvent) => {
    if (!recording || ["Shift", "Control", "Alt", "Meta", "Tab"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") return stop();
    const combo = readCombo(event);
    const problem = keyProblem(combo, recording, keys, mac);
    if (problem) return setMessage(problem);
    updateLibrary((l) => ({ ...l, keys: { ...l.keys, [recording]: combo } }));
    stop();
  };
  return (
    <Dialog className="shortcuts" aria-label="Keyboard shortcuts" onClose={() => (recording ? stop() : shortcutsOpen.set(false))} onKeyDown={record}>
      <header>
        <h2>Keyboard shortcuts</h2>
        <Button
          variant="ghost"
          onClick={() => {
            updateLibrary((l) => ({ ...l, keys: DEFAULT_KEYS }));
            stop();
          }}
        >
          Restore defaults
        </Button>
        <IconButton icon={X} label="Close" onClick={() => shortcutsOpen.set(false)} />
      </header>
      <p className="caption" role="status">
        {message}
      </p>
      <ul>
        {(Object.keys(KEY_LABELS) as KeyAction[]).map((action) => {
          const shown = showKeys(keys[action], mac);
          return (
            <li key={action}>
              <span>{KEY_LABELS[action]}</span>
              <Button
                className={recording === action ? "bind rec" : "bind"}
                aria-label={`Change shortcut for ${KEY_LABELS[action]}, now ${shown}`}
                onClick={() => {
                  setRecording(action);
                  setMessage(HELP);
                }}
              >
                {recording === action ? "Press keys" : shown}
              </Button>
            </li>
          );
        })}
        <li>
          <span>Open bench tool 1 to 9</span>
          <kbd>{mac ? "⌥" : "Alt"} 1 to 9</kbd>
        </li>
      </ul>
    </Dialog>
  );
}

export const ShortcutsDialog = () => (useStore(shortcutsOpen) ? <ShortcutsContent /> : null);
