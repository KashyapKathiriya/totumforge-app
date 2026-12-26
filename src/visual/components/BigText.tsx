import { formatBytes } from "@/bridge";
import { lineCount } from "@/visual/lib/bigText";

const SHOWN = 2000;

/** Stands in for a text box when the text is too long to edit. */
export function BigText({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div className="big-text" id={id} role="group" aria-label={label} tabIndex={-1}>
      <p>
        <b>
          {lineCount(value).toLocaleString("en")} lines, {formatBytes(new Blob([value]).size)}.
        </b>{" "}
        This is too long to edit here, so only the start is shown. The tool still works on all of it. Clear it to type again.
      </p>
      <pre tabIndex={0} role="region" aria-label={`Start of ${label.toLowerCase()}`}>
        {value.slice(0, SHOWN)}
      </pre>
    </div>
  );
}
