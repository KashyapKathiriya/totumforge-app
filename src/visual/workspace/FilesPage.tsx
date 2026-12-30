"use client";
import dynamic from "next/dynamic";

// The file list and its store load when this page opens, not when a link to it comes into view.
export const FilesPage = dynamic(() => import("./Files").then((module) => module.Files), {
  ssr: false,
  loading: () => <p className="muted">Opening your files</p>,
});
