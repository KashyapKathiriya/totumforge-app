"use client";
import { FilePlus2, FileText, FolderOpen, Presentation, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { collab, type AppKind, type DocInfo, type Session } from "@/bridge/collab";
import { Button, IconButton } from "@/visual/components/controls";
import { Dialog } from "@/visual/shell/Dialog";
import { toast } from "@/visual/lib/ui";
import { me } from "./person";
import "./collab.css";

/** Away this long, a shared tab lets go of its connection. */
const IDLE = 120_000;
const WORDS = {
  document: { one: "document", new: "New document", icon: FileText, slug: "document-editor" },
  board: { one: "board", new: "New board", icon: Presentation, slug: "collaborative-whiteboard" },
};

/** Re-renders when the session's status, people or title change. */
function useSessionChanges(session: Session | null) {
  const [, setVersion] = useState(0);
  useEffect(() => session?.subscribe(() => setVersion((v) => v + 1)), [session]);
}

interface Props {
  kind: AppKind;
  onBench?: boolean;
  /** Buttons beside "New", such as opening a file. */
  extra?: (open: (id: string) => void) => ReactNode;
  children: (session: Session, back: () => void) => ReactNode;
}

/** The list of documents, and the one that is open. Shared by the editor and the whiteboard. */
export function CollabScreen({ kind, onBench, extra, children }: Props) {
  const words = WORDS[kind];
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [documents, setDocuments] = useState<DocInfo[] | null>(null);
  const [doomed, setDoomed] = useState<DocInfo | null>(null);
  const [problem, setProblem] = useState("");
  useSessionChanges(session);

  const show = (id: string | null) => {
    if (onBench) return router.push(`/tools/${words.slug}${id ? `#d=${id}` : ""}`);
    history.replaceState(history.state, "", id ? `#d=${id}` : location.pathname);
    setProblem("");
    setOpenId(id);
  };

  // A share link holds its secret after the #, which browsers never send to a server. It leaves the address once read.
  useEffect(() => {
    if (onBench) return;
    const read = () => {
      const [, type, value] = /^#([sd])=([\w-]+)$/.exec(location.hash) ?? [];
      if (type === "d") setOpenId(value);
      if (type !== "s") return;
      history.replaceState(history.state, "", location.pathname);
      collab
        .join(kind, value)
        .then((joined) => {
          history.replaceState(history.state, "", `#d=${joined.id}`);
          setOpenId(joined.id);
        })
        .catch((error: Error) => setProblem(error.message));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [kind, onBench]);

  useEffect(() => {
    if (!openId) return;
    let live = true;
    let opened: Session | null = null;
    collab
      .open(openId)
      .then((next) => {
        if (!live) return void next.close();
        opened = next;
        next.setPerson(me());
        setSession(next);
      })
      .catch((error: Error) => {
        if (!live) return;
        setProblem(error.message);
        setOpenId(null);
      });
    return () => {
      live = false;
      setSession(null);
      void opened?.close();
    };
  }, [openId]);

  useEffect(() => {
    if (!session) return;
    let timer: ReturnType<typeof setTimeout>;
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.hidden) {
        // Hiding is often the last thing a page hears before it is closed.
        void session.flush();
        timer = setTimeout(session.pause, IDLE);
      } else session.resume();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [session]);

  useEffect(() => {
    if (openId) return;
    let live = true;
    collab
      .list(kind)
      .then((all) => live && setDocuments(all))
      .catch(
        () => live && setProblem("This browser is not letting the site save anything, so documents cannot be kept. Private windows often do this."),
      );
    return () => {
      live = false;
    };
  }, [kind, openId]);

  if (openId)
    return session && session.id === openId ? (
      children(session, () => show(null))
    ) : (
      <div className="collab" aria-busy="true">
        <p className="caption collab-note" role="status">
          Opening
        </p>
      </div>
    );

  const create = () => void collab.create(kind).then((made) => show(made.id));
  const erase = async () => {
    const { id, title } = doomed!;
    setDoomed(null);
    await collab.remove(id);
    setDocuments(await collab.list(kind));
    toast(`${title} deleted from this device`);
  };

  return (
    <div className="collab collab-home">
      <div className="row">
        <Button variant="default" icon={FilePlus2} onClick={create}>
          {words.new}
        </Button>
        {!onBench && extra?.(show)}
      </div>
      {problem && (
        <p className="collab-problem" role="alert">
          {problem}
        </p>
      )}
      {documents && documents.length > 0 ? (
        <ul className="collab-list" aria-label={`Your ${words.one}s`}>
          {documents.map((each) => (
            <li key={each.id}>
              <button type="button" className="collab-open" onClick={() => show(each.id)}>
                <words.icon aria-hidden />
                <span className="collab-name">{each.title || `Untitled ${words.one}`}</span>
                <span className="caption">
                  {each.secret ? "Shared · " : ""}
                  {new Date(each.updated).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </span>
              </button>
              <IconButton label={`Delete ${each.title}`} icon={Trash2} onClick={() => setDoomed(each)} />
            </li>
          ))}
        </ul>
      ) : (
        documents && (
          <div className="collab-empty">
            <FolderOpen aria-hidden />
            <p>Your {words.one}s are saved in this browser and listed here.</p>
          </div>
        )
      )}
      {doomed && (
        <Dialog className="collab-dialog" aria-labelledby="doomed-title" onClose={() => setDoomed(null)}>
          <h2 id="doomed-title">Delete “{doomed.title}”?</h2>
          <p>
            It is removed from this device and cannot be brought back.
            {doomed.secret ? " Its links keep working and others keep their copy. To end that, open it and stop sharing first." : ""}
          </p>
          <div className="row">
            <Button onClick={() => setDoomed(null)}>Keep it</Button>
            <Button variant="default" onClick={() => void erase()}>
              Delete
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
