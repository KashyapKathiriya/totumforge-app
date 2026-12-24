"use client";
import { FileText, ImageOff } from "lucide-react";
import { useEffect, useState } from "react";

/** An address for showing a file on the page. It is released when the file is no longer shown. */
export function useFileUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const created = URL.createObjectURL(blob);
    // The address can only be made in the browser, and it has to be released again.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(created);
    return () => {
      URL.revokeObjectURL(created);
      setUrl(undefined);
    };
  }, [blob]);
  return url;
}

/** A small picture of the file, or an icon when the browser cannot show it. */
export function Thumbnail({ blob, type = "" }: { blob: Blob; type?: string }) {
  const image = type.startsWith("image/");
  const url = useFileUrl(image ? blob : undefined);
  const [failed, setFailed] = useState(false);
  if (!image || failed) return <span className="thumbnail">{image ? <ImageOff aria-hidden /> : <FileText aria-hidden />}</span>;
  // The address points at a file in memory, which the Next.js image service cannot reach.
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className="thumbnail" src={url} alt="" onError={() => setFailed(true)} /> : <span className="thumbnail" />;
}
