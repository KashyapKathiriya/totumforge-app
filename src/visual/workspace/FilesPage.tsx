"use client";
import dynamic from "next/dynamic";

// The file list and its store load when this page opens, not when a link to it comes into view.
export const FilesPage = dynamic(() => import("./FilesView").then((module) => module.Files), {
  ssr: false,
  loading: () => (
    <div className="ws-files" aria-busy="true">
      <p className="sr-only" role="status">
        Opening your files
      </p>
    </div>
  ),
});
