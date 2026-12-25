"use client";
import { X } from "lucide-react";
import { useMemo, useState } from "react";
import type { EngineFile } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { copyText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import { Area, engineText, Field, OpenButton, readText, useEngine } from "./textdev-common";

interface Body {
  type: string;
  schema: string;
  sample: string;
}
interface Operation {
  method: string;
  path: string;
  summary: string;
  description: string;
  tags: string[];
  deprecated: boolean;
  parameters: { name: string; in: string; required: boolean; type: string; description: string }[];
  request?: Body;
  responses: { status: string; description: string; body?: Body }[];
}
interface Spec {
  title: string;
  version: string;
  spec: string;
  description: string;
  servers: string[];
  operations: Operation[];
  schemas: { name: string; sample: string }[];
}

const SAMPLE = `openapi: 3.0.3
info:
  title: Workshop API
  version: "1.0"
servers:
  - url: https://api.example.com/v1
paths:
  /tools:
    get:
      summary: List tools
      parameters:
        - { name: limit, in: query, schema: { type: integer, default: 20 } }
      responses:
        "200":
          description: The tools
          content:
            application/json:
              schema: { type: array, items: { $ref: "#/components/schemas/Tool" } }
    post:
      summary: Add a tool
      requestBody:
        content:
          application/json:
            schema: { $ref: "#/components/schemas/Tool" }
      responses:
        "201": { description: Created }
components:
  schemas:
    Tool:
      type: object
      properties:
        id: { type: integer, readOnly: true }
        name: { type: string, example: Chisel }
        added: { type: string, format: date }
`;
const MAX_FILE = 5 * 1024 * 1024;

const Sample = ({ title, body }: { title: string; body: Body }) => (
  <div>
    <div className="row wrap">
      <span className="caption">
        {title} · {body.type}
        {body.schema && ` · ${body.schema}`}
      </span>
      <Button variant="ghost" onClick={() => copyText(body.sample, "Sample copied")}>
        Copy
      </Button>
    </div>
    <pre className="td-out">{body.sample}</pre>
  </div>
);

function OperationRow({ op }: { op: Operation }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span className="td-method">{op.method}</span> <code>{op.path}</code> <span className="caption">{op.summary}</span>
        {op.deprecated && <span className="caption"> (deprecated)</span>}
      </summary>
      {open && (
        <div>
          {op.description && <p>{op.description}</p>}
          {op.parameters.length > 0 && (
            <ul>
              {op.parameters.map((p) => (
                <li key={`${p.in} ${p.name}`}>
                  <code>{p.name}</code> in {p.in}, {p.type || "any"}
                  {p.required && ", required"} <span className="caption">{p.description}</span>
                </li>
              ))}
            </ul>
          )}
          {op.request && <Sample title="Request" body={op.request} />}
          {op.responses.map((response) => (
            <div key={response.status}>
              <p>
                <strong>{response.status}</strong> {response.description}
              </p>
              {response.body && <Sample title="Response" body={response.body} />}
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

export default function OpenApiViewer({ onBench }: ViewProps) {
  // Kept in memory only, because a spec may describe a private system.
  const [source, setSource] = useState<string | EngineFile>("");
  const [filter, setFilter] = useState("");
  const { output, error } = useEngine("openapi-viewer", source ? { spec: source } : null);
  const spec = useMemo(() => (output ? (JSON.parse(engineText(output)) as Spec) : null), [output]);
  const open = (file: EngineFile) => readText(file, MAX_FILE, setSource);
  useActiveTool({
    slug: "openapi-viewer",
    addFiles: onBench
      ? undefined
      : ([file]) => {
          if (file) open(file);
          return Boolean(file);
        },
    setText: onBench ? undefined : setSource,
  });
  const wanted = filter.trim().toLowerCase();
  const shown = spec?.operations.filter((op) => `${op.method} ${op.path} ${op.summary} ${op.tags.join(" ")}`.toLowerCase().includes(wanted)) ?? [];

  return (
    <div className="view">
      <div className="row wrap">
        <OpenButton accept=".json,.yaml,.yml" onFile={open} />
        <Button onClick={() => setSource(SAMPLE)}>Try a sample</Button>
        <Button
          icon={X}
          disabled={!source}
          onClick={() => {
            const before = source;
            setSource("");
            toast("Spec closed", () => setSource(before));
          }}
        >
          Clear
        </Button>
      </div>
      {(!source || error) && (
        <Area label="Or paste a spec in JSON or YAML" value={typeof source === "string" ? source : ""} onChange={setSource} rows={8} />
      )}
      {error && <ErrorBox error={error} />}
      {spec && (
        <>
          <h2>
            {spec.title} <span className="caption">{[spec.version, spec.spec].filter(Boolean).join(" · ")}</span>
          </h2>
          {spec.description && <p style={{ whiteSpace: "pre-line" }}>{spec.description}</p>}
          {spec.servers.length > 0 && <p className="caption">Servers: {spec.servers.join(", ")}</p>}
          <Field label={`Filter ${spec.operations.length} operations`} value={filter} onChange={setFilter} placeholder="Path, method or tag" />
          <div className="td-rows">
            {shown.slice(0, 300).map((op) => (
              <OperationRow key={`${op.method} ${op.path}`} op={op} />
            ))}
          </div>
          {shown.length > 300 && <p className="caption">The first 300 are shown. Filter to find others.</p>}
          {spec.schemas.length > 0 && (
            <>
              <h3>Schemas</h3>
              <div className="td-rows">
                {spec.schemas.slice(0, 300).map((schema) => (
                  <details key={schema.name}>
                    <summary>{schema.name}</summary>
                    <pre className="td-out">{schema.sample}</pre>
                  </details>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
