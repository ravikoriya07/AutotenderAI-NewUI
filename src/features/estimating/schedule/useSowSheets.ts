import { useEffect, useState } from "react";
import {
  fetchSowSheets,
  type SowSheetOption,
  type SowSource,
} from "@/services/sowService";

export type SowSheets = {
  loading: boolean;
  /** True once the sheet list came back, even if it was empty. */
  loaded: boolean;
  error: string;
  sheets: SowSheetOption[];
  /** Ticked sheet indexes. None are ticked at first, as before. */
  selected: number[];
};

const empty: SowSheets = {
  loading: false,
  loaded: false,
  error: "",
  sheets: [],
  selected: [],
};

/** Loads the sheets of the chosen schedule (POST /sow/sheets) whenever it changes. */
export function useSowSheets(jobId: string, source: SowSource | null) {
  const [state, setState] = useState<SowSheets & { source: SowSource | null }>({
    ...empty,
    source,
  });
  useEffect(() => {
    if (!source) {
      setState({ ...empty, source });
      return;
    }
    const controller = new AbortController();
    setState({ ...empty, loading: true, source });
    fetchSowSheets(jobId, source, controller.signal)
      .then((sheets) => setState({ ...empty, loaded: true, sheets, source }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          ...empty,
          loaded: true,
          error: err instanceof Error ? err.message : "Could not load sheets.",
          source,
        });
      });
    return () => controller.abort();
  }, [jobId, source]);
  const current: SowSheets =
    state.source === source
      ? state
      : source
        ? { ...empty, loading: true }
        : empty;
  const setSelected = (selected: number[]) =>
    setState((old) => (old.source === source ? { ...old, selected } : old));
  return { ...current, setSelected };
}
