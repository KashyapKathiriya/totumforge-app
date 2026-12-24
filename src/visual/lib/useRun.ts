import { useCallback, useEffect, useRef, useState } from "react";
import { run, ToolError, type InputValues, type OptionValues, type RunResult, type ToolErrorInfo } from "@/bridge";

export interface RunState {
  /** The last good result. It stays while a newer run fails. */
  result: RunResult | null;
  error: ToolErrorInfo | null;
  running: boolean;
  progress: { fraction: number; label?: string } | null;
}
const IDLE: RunState = { result: null, error: null, running: false, progress: null };

export const toErrorInfo = (error: unknown): ToolErrorInfo =>
  error instanceof ToolError ? error.info : { code: "internal", message: "Something went wrong.", details: String(error) };

/** Runs one tool. A newer run cancels the older one, so a stale result never replaces a newer one. */
export function useRun(slug: string) {
  const [state, setState] = useState<RunState>(IDLE);
  const controller = useRef<AbortController | null>(null);

  const start = useCallback(
    async (inputs: InputValues, options: OptionValues): Promise<RunResult | null> => {
      controller.current?.abort();
      const mine = (controller.current = new AbortController());
      setState((current) => ({ ...current, running: true, progress: null }));
      try {
        const result = await run(slug, inputs, options, {
          signal: mine.signal,
          onProgress: (fraction, label) => {
            if (!mine.signal.aborted) setState((current) => ({ ...current, progress: { fraction, label } }));
          },
        });
        if (mine.signal.aborted) return null;
        setState({ result, error: null, running: false, progress: null });
        return result;
      } catch (error) {
        if (!mine.signal.aborted) setState((current) => ({ ...current, error: toErrorInfo(error), running: false, progress: null }));
        return null;
      }
    },
    [slug],
  );
  const reset = useCallback(() => {
    controller.current?.abort();
    setState(IDLE);
  }, []);

  /** Stops the run and keeps the last good result. */
  const stop = useCallback(() => {
    controller.current?.abort();
    setState((current) => ({ ...current, running: false, progress: null }));
  }, []);

  useEffect(() => stop, [stop]);
  return { ...state, start, stop, reset };
}
