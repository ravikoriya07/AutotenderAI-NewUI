import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAnalyzeDoorsMatches,
  postAnalyzeDoors,
  postAnalyzeDoorsAdd,
  postAnalyzeDoorsRemove,
} from "@/services/doorFinderService";
import {
  clearQtoDoorFinder,
  loadQtoDoorFinder,
  restoredKind,
  saveQtoDoorFinder,
  type CommittedRoi,
  type MatchResult,
} from "./qtoStorage";
import type { AnalyzeKind, Confirm, Notify } from "./useAutoCount";
import type { ResultForm } from "./useSavedItems";

/**
 * Door Finder, as in the live app: box a region, Find Doors marks the doors in
 * it; a box drawn after a run adds a door the finder missed; the × on a door
 * removes it. The last result is kept per drawing for the browser session.
 */
export function useDoorFinder({
  jobId,
  path,
  confidence,
  setLastKind,
  notify,
  confirm,
  showResult,
}: {
  jobId: string;
  path: string;
  /** Shared with Auto Count's slider, like the live app. */
  confidence: number;
  setLastKind: (kind: AnalyzeKind) => void;
  notify: Notify;
  confirm: Confirm;
  showResult: (scroll: boolean, form?: ResultForm) => void;
}) {
  const [roi, setRoi] = useState<CommittedRoi | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  // The result card's count: the run's total, then the list after a change.
  const [count, setCount] = useState(0);
  const current = useRef(path);
  current.current = path;
  const resultRef = useRef(result);
  resultRef.current = result;

  const refresh = useCallback(
    async (forPath: string) => {
      const matches = await getAnalyzeDoorsMatches({
        job_id: jobId,
        file_path: forPath,
      });
      if (current.current !== forPath || !resultRef.current) return;
      const next = { ...resultRef.current, matches };
      setResult(next);
      saveQtoDoorFinder(jobId, forPath, next);
      setCount(matches.length);
    },
    [jobId],
  );

  // Opening a drawing restores its doors; when doors were the last analysis
  // they are re-read from the server, like the live app.
  useEffect(() => {
    setLoading(false);
    setRoi(null);
    const stored = path ? loadQtoDoorFinder(jobId, path) : null;
    resultRef.current = stored;
    setResult(stored);
    setCount(stored ? stored.matches.length : 0);
    if (stored && restoredKind(jobId, path) === "doorFinder")
      refresh(path).catch(() => {
        /* keep the stored doors */
      });
  }, [jobId, path]);

  const analyze = useCallback(async () => {
    if (!jobId || !path) return;
    const last = resultRef.current;
    if (!roi && !last) return;
    const forPath = path;
    if (last && roi) {
      // A box after a run is a door the finder missed.
      if (last.pageNumber !== roi.pageNumber) {
        notify("error", "Draw on the same page as the current analysis.");
        return;
      }
      setLoading(true);
      try {
        await postAnalyzeDoorsAdd({
          job_id: jobId,
          file_path: forPath,
          item: roi.roi,
        });
        await refresh(forPath);
        if (current.current !== forPath) return;
        setRoi(null);
        setLastKind("doorFinder");
        notify("success", "Door added.");
        showResult(true, "add");
      } catch {
        if (current.current === forPath) notify("error", "Could not add door.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
      return;
    }
    const box = roi ?? last!;
    setLoading(true);
    try {
      const res = await postAnalyzeDoors({
        job_id: jobId,
        file_path: forPath,
        roi: box.roi,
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
      setLastKind("doorFinder");
      saveQtoDoorFinder(jobId, forPath, next);
      const n = res.total_found ?? next.matches.length;
      setCount(n);
      notify(
        "success",
        n > 0 ? `Found ${n} door${n === 1 ? "" : "s"}` : "No doors found",
      );
      showResult(true);
    } catch {
      if (current.current === forPath) notify("error", "Door finder failed.");
    } finally {
      if (current.current === forPath) setLoading(false);
    }
  }, [jobId, path, roi, confidence, refresh, notify, setLastKind, showResult]);

  const remove = useCallback(
    async (matchId: string | number) => {
      if (!jobId || !path || loading) return;
      const ok = await confirm({
        title: "Remove door?",
        text: "Are you sure you want to remove this door highlight?",
        confirmText: "Remove",
      });
      if (!ok) return;
      const forPath = path;
      setLoading(true);
      try {
        await postAnalyzeDoorsRemove({
          job_id: jobId,
          file_path: forPath,
          item_id: String(matchId),
        });
        await refresh(forPath);
        if (current.current === forPath) notify("success", "Door removed.");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not remove door.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [jobId, path, loading, confirm, refresh, notify],
  );

  const clear = useCallback(() => {
    if (jobId && path) clearQtoDoorFinder(jobId, path);
    setRoi(null);
    setResult(null);
    setLoading(false);
    setCount(0);
  }, [jobId, path]);

  return {
    roi,
    setRoi,
    result,
    loading,
    count,
    analyze,
    remove,
    clear,
  };
}
