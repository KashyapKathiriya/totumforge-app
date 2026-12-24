"use client";
import { TriangleAlert } from "lucide-react";
import type { ToolErrorInfo } from "@/bridge";
import { Button } from "./controls";

/** Says what failed and how to fix it. The library's own message stays behind "Details". */
export function ErrorBox({ error, onGoTo }: { error: ToolErrorInfo; onGoTo?: (line: number, column: number) => void }) {
  const { at } = error;
  return (
    <div className="tool-error" role="alert">
      <TriangleAlert aria-hidden />
      <div>
        <p>{error.message}</p>
        {error.fix && <p>{error.fix}</p>}
        {error.details && (
          <details>
            <summary>Details</summary>
            <p className="mono">{error.details}</p>
          </details>
        )}
      </div>
      {at && onGoTo && <Button onClick={() => onGoTo(at.line, at.column)}>Go to line {at.line}</Button>}
    </div>
  );
}
