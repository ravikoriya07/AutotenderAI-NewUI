import { useEffect, useState } from "react";
import { fetchSavedSowSplit, type SowSplit } from "@/services/sowService";

export type SavedSplit = {
  /** loading: request running. finishing: all steps ticked, results show next. */
  phase: "loading" | "finishing" | "ready";
  split: SowSplit | null;
};

/** Loads the project's saved trade split, as the old screen did on opening a project. */
export function useSavedSplit(jobId: string): SavedSplit {
  const [state, setState] = useState<SavedSplit & { jobId: string }>({
    jobId,
    phase: "loading",
    split: null,
  });
  useEffect(() => {
    const controller = new AbortController();
    let timer = 0;
    setState({ jobId, phase: "loading", split: null });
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
  }, [jobId]);
  return state.jobId === jobId ? state : { phase: "loading", split: null };
}
