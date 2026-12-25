"use client";
import { Copy, Download, ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { useFileUrl } from "@/visual/components/FilePicture";
import { chooseFiles, copyText, downloadText } from "@/visual/lib/output";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { engineText, Field, Select, useEngine } from "./textdev-common";

const START = {
  title: "Hand tools for small workshops | Berger",
  description: "Chisels, planes and saws, sharpened and ready to use. Built to be repaired, and shipped across Europe in two days.",
  url: "https://example.com/tools",
  image: "",
  alt: "",
  site: "Berger Tools",
  handle: "",
  card: "large",
  type: "website",
};
const draft = savedStore("totumforge.meta-tags", (value): typeof START =>
  isRecord(value)
    ? (Object.fromEntries(Object.entries(START).map(([k, v]) => [k, typeof value[k] === "string" ? value[k] : v])) as typeof START)
    : START,
);
const host = (url: string) => /^https?:\/\/([^/?#]+)/i.exec(url)?.[1] ?? "example.com";

export default function MetaTags() {
  const values = useStore(draft);
  const set = (key: keyof typeof START) => (value: string) => draft.set({ ...values, [key]: value });
  const [picture, setPicture] = useState<Blob | null>(null);
  const pictureUrl = useFileUrl(picture ?? undefined);
  const { output, error } = useEngine("meta-tags", values);
  const code = engineText(output);
  const copy = () => code && copyText(code, "Tags copied");
  const download = () => code && downloadText(code, "meta-tags.html");
  useActiveTool({ slug: "meta-tags", copy, download });

  return (
    <div className="view">
      <div className="td-grid">
        <div>
          <Field label="Title" value={values.title} onChange={set("title")} />
          <Field label="Description" value={values.description} onChange={set("description")} />
          <Field label="Page address" value={values.url} onChange={set("url")} placeholder="https://" />
          <Field label="Image address" value={values.image} onChange={set("image")} placeholder="https://, ideally 1200 by 630" />
          <Field label="Image description" value={values.alt} onChange={set("alt")} />
          <div className="td-fields">
            <Field label="Site name" value={values.site} onChange={set("site")} />
            <Field label="X handle" value={values.handle} onChange={set("handle")} placeholder="@name" />
            <Select
              label="X card"
              value={values.card}
              onChange={set("card")}
              choices={[
                ["large", "Large picture"],
                ["summary", "Small picture"],
              ]}
            />
            <Select
              label="Page type"
              value={values.type}
              onChange={set("type")}
              choices={[
                ["website", "Website"],
                ["article", "Article"],
                ["product", "Product"],
              ]}
            />
          </div>
          {error && <ErrorBox error={error} />}
          {output?.kind === "text" && (
            <div role="status">
              <ul className="caption">
                {output.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div>
          <span className="field-label">Search result</span>
          <div className="td-stage pad" tabIndex={0} role="group" aria-label="Preview">
            <div className="td-result">
              <small>{values.url || "https://example.com"}</small>
              <b className="clip">{values.title}</b>
              <small className="td-clamp">{values.description}</small>
            </div>
          </div>
          <span className="field-label">Shared link</span>
          <div className="td-stage pad" tabIndex={0} role="group" aria-label="Preview">
            <div className="td-share">
              <div className="picture" style={pictureUrl ? { backgroundImage: `url("${pictureUrl}")` } : undefined}>
                {!pictureUrl && (values.image ? "The image is on another site, which this page cannot load" : "No image")}
              </div>
              <div>
                <small>{host(values.url)}</small>
                <div>
                  <strong>{values.title}</strong>
                </div>
                <div className="td-clamp">{values.description}</div>
              </div>
            </div>
          </div>
          <div className="row wrap">
            <Button icon={ImagePlus} onClick={() => chooseFiles({ accept: "image/*" }, ([file]) => setPicture(file?.blob ?? null))}>
              Preview with a local image
            </Button>
            {picture && (
              <Button icon={X} onClick={() => setPicture(null)}>
                Remove it
              </Button>
            )}
          </div>
          <p className="caption">Previews are approximate. Each search engine and app lays them out its own way.</p>
        </div>
      </div>
      <pre className="td-out">{code}</pre>
      <div className="row wrap">
        <Button variant="primary" icon={Copy} disabled={!code} onClick={copy}>
          Copy tags
        </Button>
        <Button icon={Download} disabled={!code} onClick={download}>
          Download
        </Button>
      </div>
    </div>
  );
}
