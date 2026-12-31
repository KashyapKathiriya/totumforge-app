"use client";
import { platform } from "@/platform/current";
import { Input } from "@/visual/components/ui/input";
import { ArrowLeft, Cloud, CloudOff, Copy, HardDrive, Loader, Maximize2, Minimize2, Share2, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Session } from "@/bridge/collab";
import { Button, IconButton } from "@/visual/components/controls";
import { Dialog } from "@/visual/shell/Dialog";
import { copyText } from "@/visual/lib/output";
import { me, saveMe } from "./person";

/** Fills the window without moving the editor in the page, so nothing in it is lost. */
export function useExpand(target: RefObject<HTMLElement | null>, initially: boolean) {
  const [expanded, setExpanded] = useState(initially);
  useEffect(() => {
    const element = target.current;
    if (!element || !expanded || !element.showPopover) return;
    element.setAttribute("popover", "manual");
    element.showPopover();
    const onKey = (event: KeyboardEvent) =>
      event.key === "Escape" && !event.defaultPrevented && !document.querySelector("[data-slot=dialog-content]") && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      element.removeAttribute("popover");
    };
  }, [expanded, target]);
  return [expanded, () => setExpanded((now) => !now)] as const;
}

function describe(session: Session) {
  const others = session.people().filter((person) => !person.self).length;
  switch (session.status()) {
    case "local":
      return { icon: HardDrive, text: "Saved on this device" };
    case "connecting":
      return { icon: Loader, text: "Connecting" };
    case "waiting":
      return { icon: Cloud, text: "Waiting for someone who has this" };
    case "live":
      return { icon: Cloud, text: others ? `Live with ${others} ${others === 1 ? "other" : "others"}` : "Shared. Only you are here" };
    case "offline":
      return { icon: CloudOff, text: "Offline. Changes will sync" };
    case "unavailable":
      return { icon: CloudOff, text: "Live sharing unavailable. Saved here" };
  }
}

interface Props {
  session: Session;
  slug: string;
  expanded: boolean;
  onExpand: () => void;
  onBack: () => void;
  actions?: ReactNode;
}

export function WorkBar({ session, slug, expanded, onExpand, onBack, actions }: Props) {
  const [sharing, setSharing] = useState(false);
  const info = session.info();
  const status = describe(session);
  const people = session.people();
  const field = useRef<HTMLInputElement>(null);
  // The title may be changed by someone else. Do not replace it under your own cursor.
  useEffect(() => {
    if (field.current && document.activeElement !== field.current) field.current.value = info.title;
  }, [info.title]);

  return (
    <div className="collab-bar">
      <IconButton label={`Back to your ${session.kind}s`} icon={ArrowLeft} onClick={onBack} />
      <input
        ref={field}
        className="collab-title"
        aria-label="Title"
        defaultValue={info.title}
        readOnly={session.role === "view"}
        maxLength={200}
        onChange={(event) => session.setTitle(event.target.value)}
      />
      <span className="collab-status caption" role="status">
        <status.icon aria-hidden />
        <span>{status.text}</span>
      </span>
      {session.role === "view" && <span className="collab-chip">View only</span>}
      {people.length > 1 && (
        <ul className="collab-people" aria-label="People here">
          {people.slice(0, 4).map((person) => (
            <li key={person.id} style={{ background: person.color }} data-tip={person.self ? `${person.name} (you)` : person.name}>
              <span aria-hidden>{person.name.slice(0, 2).toUpperCase()}</span>
              <span className="sr-only">{person.self ? `${person.name} (you)` : person.name}</span>
            </li>
          ))}
          {people.length > 4 && <li className="more">+{people.length - 4}</li>}
        </ul>
      )}
      <div className="collab-actions">
        {actions}
        <Button variant="default" icon={info.secret ? Users : Share2} onClick={() => setSharing(true)}>
          <span className="label">Share</span>
        </Button>
        <IconButton label={expanded ? "Exit full window" : "Full window"} icon={expanded ? Minimize2 : Maximize2} onClick={onExpand} />
      </div>
      {sharing && <ShareDialog session={session} slug={slug} onClose={() => setSharing(false)} />}
    </div>
  );
}

function ShareDialog({ session, slug, onClose }: { session: Session; slug: string; onClose: () => void }) {
  const [links, setLinks] = useState<{ edit?: string; view: string } | null>(null);
  const [name, setName] = useState(() => me().name);
  const shared = Boolean(session.info().secret);
  const link = (secret: string) => `${platform.siteOrigin()}/tools/${slug}#s=${secret}`;
  const share = () => void session.share().then(setLinks);
  useEffect(() => {
    if (session.info().secret) void session.share().then(setLinks);
  }, [session]);

  const rename = (value: string) => {
    setName(value);
    const next = { ...me(), name: value.trim().slice(0, 40) || "Guest" };
    saveMe(next);
    session.setPerson(next);
  };
  const row = (label: string, hint: string, secret: string) => (
    <div className="collab-link">
      <div>
        <strong>{label}</strong>
        <p className="caption">{hint}</p>
      </div>
      <Button
        icon={Copy}
        aria-label={`Copy link: ${label.toLowerCase()}`}
        data-link={link(secret)}
        onClick={() => void copyText(link(secret), "Link copied")}
      >
        Copy link
      </Button>
    </div>
  );

  return (
    <Dialog className="collab-dialog" aria-labelledby="share-title" onClose={onClose}>
      <h2 id="share-title">Share</h2>
      <p>Anyone with the link can join. What you make is encrypted on your device, so the server cannot read it.</p>
      <label className="field">
        <span className="field-label">Your name</span>
        <Input value={name} maxLength={40} onChange={(event) => rename(event.target.value)} />
      </label>
      {links ? (
        <>
          {links.edit && row("Can edit", "Reads and changes it", links.edit)}
          {row("Can view", "Reads it, changes nothing", links.view)}
          <p className="caption" role="status">
            {session.copy() === "kept"
              ? "Links open at any time. An encrypted copy is kept online until you stop sharing."
              : session.copy() === "too large"
                ? `This ${session.kind} is too large to keep online, so links open only while someone who has it is here.`
                : `A link opens while someone who has the ${session.kind} is online. Keep this tab open while others join.`}
          </p>
        </>
      ) : null}
      <div className="row">
        {shared && session.role === "edit" && (
          <Button
            onClick={() => {
              void session.stopSharing();
              setLinks(null);
              onClose();
            }}
          >
            Stop sharing
          </Button>
        )}
        <span className="spacer" />
        {!links && !shared && (
          <Button variant="default" icon={Share2} onClick={share}>
            Create link
          </Button>
        )}
        <Button onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  );
}
