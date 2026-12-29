"use client";
import { Input } from "@/visual/components/ui/input";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { FIELDS, readFlac, readId3, tagKind, writeFlac, writeId3, type Cover, type Field, type Tags } from "@/visual/lib/media/tags";
import { chooseFiles } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, JobPanel, Screen, useFiles, useJob, type Picked } from "./media/kit";
import { MediaError } from "./media/media";

const LABELS: Record<Field, string> = {
  title: "Title",
  artist: "Artist",
  album: "Album",
  albumArtist: "Album artist",
  year: "Year",
  track: "Track number",
  genre: "Genre",
};
const SHARED: Field[] = ["artist", "album", "albumArtist", "year", "genre"];

interface Entry {
  kind: "mp3" | "flac" | null;
  tags: Tags;
}

function Art({ cover }: { cover: Cover }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([cover.data], { type: cover.mime })), [cover]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="media-cover" src={url} alt="Cover art" />;
}

const pickCover = (done: (cover: Cover) => void) =>
  chooseFiles({ accept: "image/jpeg,image/png" }, ([file]) => {
    if (/^image\/(jpeg|png)$/.test(file.blob.type))
      void file.blob.arrayBuffer().then((buffer) => done({ mime: file.blob.type, data: new Uint8Array(buffer) }));
  });

function TagFields({ tags, fields, onChange }: { tags: Partial<Tags>; fields: readonly Field[]; onChange: (field: Field, value: string) => void }) {
  return (
    <div className="media-settings">
      {fields.map((field) => (
        <label className="field" key={field}>
          <span className="field-label">{LABELS[field]}</span>
          <Input value={tags[field] ?? ""} onChange={(event) => onChange(field, event.target.value)} />
        </label>
      ))}
    </div>
  );
}

export default function TagEditorView({ onBench }: ViewProps) {
  const files = useFiles("tag-editor", "audio/mpeg,audio/flac,audio/x-flac,.mp3,.flac", true, onBench);
  const [entries, setEntries] = useState<Record<number, Entry>>({});
  const [shared, setShared] = useState<Partial<Tags>>({});
  const job = useJob();

  useEffect(() => {
    for (const { id, file } of files.files)
      if (!entries[id])
        void file.arrayBuffer().then((buffer) => {
          const bytes = new Uint8Array(buffer);
          const kind = tagKind(bytes);
          const tags = kind === "flac" ? readFlac(bytes) : readId3(bytes);
          setEntries((all) => (all[id] ? all : { ...all, [id]: { kind, tags } }));
        });
  }, [files.files, entries]);

  const change = (id: number, part: Partial<Tags>) => setEntries((all) => ({ ...all, [id]: { ...all[id], tags: { ...all[id].tags, ...part } } }));
  const applyAll = () => {
    const part = Object.fromEntries(Object.entries(shared).filter(([, value]) => value)) as Partial<Tags>;
    files.files.forEach(({ id }) => entries[id] && change(id, part));
  };
  const save = () =>
    job.run(async () =>
      Promise.all(
        files.files.map(async ({ id, file }) => {
          const entry = entries[id];
          if (!entry?.kind) throw new MediaError(`${file.name} is not an MP3 or FLAC file.`, "Remove it and try again.");
          const bytes = new Uint8Array(await file.arrayBuffer());
          const made = entry.kind === "flac" ? writeFlac(bytes, entry.tags) : writeId3(bytes, entry.tags);
          return { name: file.name, blob: new Blob([made], { type: entry.kind === "flac" ? "audio/flac" : "audio/mpeg" }) };
        }),
      ),
    );
  const remove = ({ id, url }: Picked) => {
    URL.revokeObjectURL(url);
    files.setFiles(files.files.filter((f) => f.id !== id));
  };

  return (
    <Screen files={files}>
      <FileBar
        files={files}
        label={files.files.length ? "Add files" : "Choose MP3 or FLAC files"}
        note={files.files.length ? `${files.files.length} files` : undefined}
      />
      {files.files.length > 1 && (
        <fieldset className="media-item">
          <legend className="field-label">For all files</legend>
          <TagFields tags={shared} fields={SHARED} onChange={(field, value) => setShared({ ...shared, [field]: value })} />
          <div className="row wrap">
            {shared.cover && <Art cover={shared.cover} />}
            <Button icon={ImagePlus} onClick={() => pickCover((cover) => setShared((s) => ({ ...s, cover })))}>
              Cover for all
            </Button>
            <Button onClick={applyAll}>Apply to all files</Button>
          </div>
        </fieldset>
      )}
      <ul className="media-list">
        {files.files.map((picked) => {
          const entry = entries[picked.id];
          return (
            <li className="media-item" key={picked.id}>
              <div className="row">
                <b className="clip grow">{picked.file.name}</b>
                <IconButton icon={Trash2} label={`Remove ${picked.file.name}`} onClick={() => remove(picked)} />
              </div>
              {entry && !entry.kind && <p className="caption">This is not an MP3 or FLAC file.</p>}
              {entry?.kind && (
                <>
                  <TagFields tags={entry.tags} fields={FIELDS} onChange={(field, value) => change(picked.id, { [field]: value })} />
                  <div className="row wrap">
                    {entry.tags.cover && <Art cover={entry.tags.cover} />}
                    <Button icon={ImagePlus} onClick={() => pickCover((cover) => change(picked.id, { cover }))}>
                      {entry.tags.cover ? "Change cover" : "Add cover"}
                    </Button>
                    {entry.tags.cover && <Button onClick={() => change(picked.id, { cover: undefined })}>Remove cover</Button>}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {files.files.length > 0 && (
        <div className="row">
          <Button variant="default" icon={Save} disabled={job.busy || files.files.some(({ id }) => !entries[id])} onClick={save}>
            Save tags
          </Button>
        </div>
      )}
      <JobPanel job={job} />
    </Screen>
  );
}
