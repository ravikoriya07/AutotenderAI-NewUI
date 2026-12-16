import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAutoCountMatches,
  postAutoCount,
  postAutoCountAdd,
  postAutoCountRemove,
} from "@/services/autoCountService";
import {
  getSearchTextMatches,
  postSearchText,
  postSearchTextAdd,
  postSearchTextRemove,
} from "@/services/searchTextService";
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

const found = (n: number) =>
  n > 0 ? `Found ${n} match${n === 1 ? "" : "es"}` : "No matches";

/**
 * Auto Count and Search Text, as in the live app. They share one result per
 * drawing (the live app's `autoCountBackend`): Auto Count boxes a symbol and
 * finds the others, Search Text highlights a text label on page 1. Each has a
 * "missing" mode to box one by hand, and the × on a match removes it. The last
 * result is kept per drawing for the browser session.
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
  // Search Text.
  const [searchTerm, setSearchTermState] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchManual, setSearchManual] = useState(false);
  // Answers for a drawing that is no longer open are dropped.
  const current = useRef(path);
  current.current = path;
  const resultRef = useRef(result);
  resultRef.current = result;
  const kindRef = useRef(lastKind);
  kindRef.current = lastKind;

  /** Re-read the matches from the endpoint of whichever analysis ran last. */
  const refresh = useCallback(
    async (kind: AnalyzeKind, forPath: string) => {
      const search = kind === "searchText";
      const matches = await (
        search ? getSearchTextMatches : getAutoCountMatches
      )({ job_id: jobId, file_path: forPath });
      if (current.current !== forPath || !resultRef.current) return;
      const next = { ...resultRef.current, matches };
      setResult(next);
      saveQtoAutoCount(jobId, forPath, next, search ? "searchText" : undefined);
      setCount(matches.length);
    },
    [jobId],
  );

  // Opening a drawing restores its last result from this session; a search
  // result is refreshed from the server, like the live app.
  useEffect(() => {
    setLoading(false);
    setSearching(false);
    setRoi(null);
    setManualAdd(false);
    setSearchManual(false);
    const stored = path ? loadQtoAutoCount(jobId, path) : null;
    const next = stored
      ? {
          pageNumber: stored.pageNumber,
          roi: stored.roi,
          matches: stored.matches,
        }
      : null;
    resultRef.current = next;
    setResult(next);
    setCount(stored ? stored.matches.length : 0);
    const kind = stored?.source === "searchText" ? "searchText" : "autoCount";
    kindRef.current = kind;
    setLastKind(kind);
    if (stored) showResult(false);
    if (stored && kind === "searchText")
      refresh("searchText", path).catch(() => {
        /* keep the stored highlights */
      });
  }, [jobId, path]);

  /** Search Text's Search button. */
  const search = useCallback(async () => {
    const term = searchTerm.trim();
    if (!term) {
      setSearchError("Search text is required.");
      return false;
    }
    if (!jobId || !path) return false;
    const forPath = path;
    setSearchError(null);
    setSearchManual(false);
    setSearching(true);
    try {
      await postSearchText({
        job_id: jobId,
        file_path: forPath,
        search_term: term,
        case_sensitive: caseSensitive,
      });
      const matches = await getSearchTextMatches({
        job_id: jobId,
        file_path: forPath,
      });
      if (current.current !== forPath) return false;
      // The live app shows search highlights on page 1, without a region.
      const next: MatchResult = {
        pageNumber: 1,
        roi: { x: 0, y: 0, width: 0, height: 0 },
        matches,
      };
      setResult(next);
      setLastKind("searchText");
      saveQtoAutoCount(jobId, forPath, next, "searchText");
      setCount(matches.length);
      showResult(true);
      notify("success", found(matches.length));
      return true;
    } catch {
      if (current.current !== forPath) return false;
      setSearchError("Search failed. Try again.");
      notify("error", "Search text failed.");
      return false;
    } finally {
      if (current.current === forPath) setSearching(false);
    }
  }, [jobId, path, searchTerm, caseSensitive, notify, setLastKind, showResult]);

  /**
   * The panel's primary button. `mode` is the panel showing: Search Text adds
   * a boxed highlight (or searches), Auto Count adds a missing match or detects.
   */
  const analyze = useCallback(
    async (mode: "autoCount" | "searchText") => {
      if (!jobId || !path) return;
      const last = resultRef.current;
      if (mode === "searchText" && !(last && roi)) return void search();
      if (!roi && !last) return;
      const forPath = path;
      if (last && roi) {
        if (last.pageNumber !== roi.pageNumber) {
          notify("error", "Draw on the same page as the current analysis.");
          return;
        }
        const searchAdd = mode === "searchText" && lastKind === "searchText";
        if (searchAdd || manualAdd) {
          setLoading(true);
          try {
            if (searchAdd)
              await postSearchTextAdd({
                job_id: jobId,
                file_path: forPath,
                item: roi.roi,
                text: searchTerm,
              });
            else
              await postAutoCountAdd({
                job_id: jobId,
                file_path: forPath,
                item: roi.roi,
              });
            await refresh(searchAdd ? "searchText" : "autoCount", forPath);
            if (current.current !== forPath) return;
            setRoi(null);
            if (!searchAdd) {
              setManualAdd(false);
              setLastKind("autoCount");
            }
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
        notify("success", found(n));
        setCount(n);
        showResult(true);
      } catch {
        if (current.current === forPath) notify("error", "Auto count failed.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [
      jobId,
      path,
      roi,
      lastKind,
      manualAdd,
      searchTerm,
      rotationInvariant,
      confidence,
      search,
      refresh,
      notify,
      setLastKind,
      showResult,
    ],
  );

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
      const kind =
        kindRef.current === "searchText" ? "searchText" : "autoCount";
      setLoading(true);
      try {
        await (
          kind === "searchText" ? postSearchTextRemove : postAutoCountRemove
        )({ job_id: jobId, file_path: forPath, item_id: String(matchId) });
        await refresh(kind, forPath);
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

  /** "Add Missing Highlight" on the tool bar. Returns false when it cannot start. */
  const toggleSearchManual = useCallback(() => {
    if (searchManual) {
      setSearchManual(false);
      setRoi(null);
      return true;
    }
    if (lastKind !== "searchText" || !resultRef.current) {
      notify("error", "Run Search first to enable manual add.");
      return false;
    }
    setSearchManual(true);
    setRoi(null);
    setSearchError(null);
    return true;
  }, [searchManual, lastKind, notify]);

  const setSearchTerm = useCallback((v: string) => {
    setSearchTermState(v);
    setSearchError(null);
  }, []);

  const clear = useCallback(() => {
    if (jobId && path) clearQtoAutoCount(jobId, path);
    setRoi(null);
    setResult(null);
    setLoading(false);
    setManualAdd(false);
    setCount(0);
    setSearchTermState("");
    setCaseSensitive(false);
    setSearchError(null);
    setSearching(false);
    setSearchManual(false);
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
    searchTerm,
    setSearchTerm,
    caseSensitive,
    setCaseSensitive,
    searchError,
    searching,
    searchManual,
    setSearchManual,
    toggleSearchManual,
  };
}
