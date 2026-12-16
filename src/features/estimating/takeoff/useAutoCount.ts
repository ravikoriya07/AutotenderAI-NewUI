import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAutoCountMatches,
  postAutoCount,
  postAutoCountAdd,
  postAutoCountRemove,
} from "@/services/autoCountService";
import {
  clearQtoAutoCount,
  loadQtoAutoCount,
  saveQtoAutoCount,
  type CommittedRoi,
  type MatchResult,
} from "./qtoStorage";

/** Which analysis ran last on this drawing (the live app's `lastAnalyzeKind`). */
export type AnalyzeKind =
  | "autoCount"
  | "searchText"
  | "doorFinder"
  | "facade"
  | "wallFinder"
  | "roomFinder"
  | "floorArea";

export type Notify = (kind: "success" | "error", text: string) => void;
export type Confirm = (prompt: {
  title: string;
  text: string;
  confirmText: string;
}) => Promise<boolean>;

/**
 * Auto Count, as in the live app: box a symbol, Analyze finds the others,
 * "Add Missing Count" boxes one the detector missed, the × on a box removes
 * it. The last result is kept per drawing for the browser session.
 */
export function useAutoCount({
  jobId,
  path,
  lastKind,
  setLastKind,
  notify,
  confirm,
  showResult,
}: {
  jobId: string;
  path: string;
  lastKind: AnalyzeKind;
  setLastKind: (kind: AnalyzeKind) => void;
  notify: Notify;
  confirm: Confirm;
  /** Show the result card (the live app's object data form); `scroll` after a run. */
  showResult: (scroll: boolean) => void;
}) {
  const [roi, setRoi] = useState<CommittedRoi | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualAdd, setManualAdd] = useState(false);
  const [rotationInvariant, setRotationInvariant] = useState(true);
  const [confidence, setConfidence] = useState(0.7);
  const [count, setCount] = useState(0);
  // Answers for a drawing that is no longer open are dropped.
  const current = useRef(path);
  current.current = path;
  const resultRef = useRef(result);
  resultRef.current = result;

  // Opening a drawing restores its last result from this session.
  useEffect(() => {
    setLoading(false);
    setRoi(null);
    setManualAdd(false);
    const stored = path ? loadQtoAutoCount(jobId, path) : null;
    setResult(
      stored
        ? {
            pageNumber: stored.pageNumber,
            roi: stored.roi,
            matches: stored.matches,
          }
        : null,
    );
    setCount(stored ? stored.matches.length : 0);
    setLastKind(stored?.source === "searchText" ? "searchText" : "autoCount");
    if (stored) showResult(false);
  }, [jobId, path]);

  /** Re-read the matches after an add or remove. */
  const refresh = useCallback(async () => {
    const forPath = path;
    const matches = await getAutoCountMatches({
      job_id: jobId,
      file_path: forPath,
    });
    if (current.current !== forPath || !resultRef.current) return;
    const next = { ...resultRef.current, matches };
    setResult(next);
    saveQtoAutoCount(jobId, forPath, next);
    setCount(matches.length);
  }, [jobId, path]);

  const analyze = useCallback(async () => {
    if (!jobId || !path) return;
    const last = resultRef.current;
    if (!roi && !last) return;
    const forPath = path;
    if (last && roi) {
      if (last.pageNumber !== roi.pageNumber) {
        notify("error", "Draw on the same page as the current analysis.");
        return;
      }
      if (manualAdd) {
        setLoading(true);
        try {
          await postAutoCountAdd({
            job_id: jobId,
            file_path: forPath,
            item: roi.roi,
          });
          await refresh();
          if (current.current !== forPath) return;
          setRoi(null);
          setManualAdd(false);
          setLastKind("autoCount");
          notify("success", "Match added.");
          showResult(true);
        } catch {
          if (current.current === forPath)
            notify("error", "Could not add match.");
        } finally {
          if (current.current === forPath) setLoading(false);
        }
        return;
      }
    }
    // A new box re-detects with it; without one, the last box runs again.
    const box = roi ?? last!;
    setLoading(true);
    try {
      const res = await postAutoCount({
        job_id: jobId,
        file_path: forPath,
        roi: box.roi,
        rotation_invariant: rotationInvariant,
        confidence,
      });
      if (current.current !== forPath) return;
      const next: MatchResult = {
        pageNumber: box.pageNumber,
        roi: box.roi,
        matches: res.matches ?? [],
      };
      setResult(next);
      setRoi(null);
      setLastKind("autoCount");
      saveQtoAutoCount(jobId, forPath, next);
      const n = res.total_found ?? res.matches?.length ?? 0;
      notify(
        "success",
        n > 0 ? `Found ${n} match${n === 1 ? "" : "es"}` : "No matches",
      );
      setCount(n);
      showResult(true);
    } catch {
      if (current.current === forPath) notify("error", "Auto count failed.");
    } finally {
      if (current.current === forPath) setLoading(false);
    }
  }, [
    jobId,
    path,
    roi,
    manualAdd,
    rotationInvariant,
    confidence,
    refresh,
    notify,
    setLastKind,
    showResult,
  ]);

  const remove = useCallback(
    async (matchId: string | number) => {
      if (!jobId || !path || loading) return;
      const ok = await confirm({
        title: "Remove match?",
        text: "Are you sure you want to remove this match?",
        confirmText: "Remove",
      });
      if (!ok) return;
      const forPath = path;
      setLoading(true);
      try {
        await postAutoCountRemove({
          job_id: jobId,
          file_path: forPath,
          item_id: String(matchId),
        });
        await refresh();
        if (current.current === forPath) notify("success", "Match removed.");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not remove match.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [jobId, path, loading, confirm, refresh, notify],
  );

  /** "Add Missing Count" on the tool bar. Returns false when it cannot start. */
  const toggleManualAdd = useCallback(() => {
    if (manualAdd) {
      setManualAdd(false);
      setRoi(null);
      return true;
    }
    if (lastKind !== "autoCount" || !resultRef.current) {
      notify("error", "Run Auto Count first to add missing symbols.");
      return false;
    }
    setManualAdd(true);
    setRoi(null);
    return true;
  }, [manualAdd, lastKind, notify]);

  const clear = useCallback(() => {
    if (jobId && path) clearQtoAutoCount(jobId, path);
    setRoi(null);
    setResult(null);
    setLoading(false);
    setManualAdd(false);
    setCount(0);
  }, [jobId, path]);

  return {
    roi,
    setRoi,
    result,
    loading,
    manualAdd,
    setManualAdd,
    rotationInvariant,
    setRotationInvariant,
    confidence,
    setConfidence,
    count,
    analyze,
    remove,
    toggleManualAdd,
    clear,
  };
}
