"use client";
/** A screen that works on one sound: it opens the file and decodes it before the body appears. */
import { useEffect, useState, type ReactNode } from "react";
import type { Sound } from "@/visual/lib/media/dsp";
import type { ViewProps } from "..";
import { FileBar, Problem, Screen, useFiles, type Picked } from "./kit";
import { decode } from "./media";
import { SOUND } from "./sound";

function Decoded({ file, children }: { file: Picked; children: (sound: Sound, file: Picked) => ReactNode }) {
  const [state, setState] = useState<{ sound?: Sound; error?: { message: string; fix?: string } }>({});
  useEffect(() => {
    let live = true;
    decode(file.file).then(
      (sound) => live && setState({ sound }),
      (error: { message: string; fix?: string }) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
  }, [file]);
  if (state.error) return <Problem message={state.error.message} fix={state.error.fix} />;
  if (!state.sound)
    return (
      <p className="caption" role="status">
        Reading the sound
      </p>
    );
  return children(state.sound, file);
}

export function OneSound({ slug, onBench, children }: ViewProps & { slug: string; children: (sound: Sound, file: Picked) => ReactNode }) {
  const files = useFiles(slug, SOUND, false, onBench);
  const file = files.files[0];
  return (
    <Screen files={files}>
      <FileBar files={files} label={file ? "Choose another file" : "Choose a sound file"} />
      {file && (
        <Decoded key={file.id} file={file}>
          {children}
        </Decoded>
      )}
    </Screen>
  );
}
