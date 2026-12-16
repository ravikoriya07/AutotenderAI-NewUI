import { useCallback, useEffect, useState } from "react";
import { fetchSavedSowSplit, type SowSplit } from "@/services/sowService";

export type SavedSplit = {
  /** loading: request running. finishing: all steps ticked, results show next. */
  phase: "loading" | "finishing" | "ready";
  split: SowSplit | null;
};

/**
 * Loads the project's saved trade split, as the old screen did on opening a
 * project. reload() loads it again; the last split is kept while it loads.
 */
export function useSavedSplit(
  jobId: string,
): SavedSplit & { reload: () => void } {
  const [state, setState] = useState<SavedSplit & { jobId: string }>({
    jobId,
    phase: "loading",
    split: null,
  });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    let timer = 0;
    setState((old) => ({
      jobId,
      phase: "loading",
      split: old.jobId === jobId ? old.split : null,
    }));
    fetchSavedSowSplit(jobId, controller.signal)
      .then((split) => {
        if (!split) return setState({ jobId, phase: "ready", split: null });
        setState({ jobId, phase: "finishing", split });
        timer = window.setTimeout(
          () => setState({ jobId, phase: "ready", split }),
          200,
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setState({ jobId, phase: "ready", split: null });
      });
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [jobId, version]);
  return state.jobId === jobId
    ? { ...state, reload }
    : { phase: "loading", split: null, reload };
}
