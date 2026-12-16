import { useCallback, useEffect, useRef, useState } from "react";
import {
  FACADE_PIXEL_TO_M,
  getAnalyzeFacadeDimensions,
  postAnalyzeFacade,
  postAnalyzeFacadeAdd,
  postAnalyzeFacadeRemove,
  type FacadeResponse,
} from "@/services/facadeAnalyzerService";
import {
  clearQtoFacade,
  loadQtoFacade,
  saveQtoFacade,
  type CommittedRoi,
  type FacadeResult,
} from "./qtoStorage";
import { facadeWindowCount } from "./facadeWindows";
import type { AnalyzeKind, Confirm, Notify } from "./useAutoCount";
import type { ResultForm } from "./useSavedItems";

/**
 * Facade, as in the live app: box a facade, Analyze Facade marks each window
 * (green, numbered). After a run a box becomes "Add window"; the × in a
 * window's corner removes it. The last result is kept per drawing for the
 * browser session (and, like the live app, not re-read on reopen).
 */
export function useFacade({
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
  const [result, setResult] = useState<FacadeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const current = useRef(path);
  current.current = path;
  const resultRef = useRef(result);
  resultRef.current = result;

  /** Re-reads the windows; count and window area follow the new list. */
  const refresh = useCallback(
    async (forPath: string) => {
      const dimensions = await getAnalyzeFacadeDimensions({
        job_id: jobId,
        file_path: forPath,
      });
      const prev = resultRef.current;
      if (current.current !== forPath || !prev) return;
      const sum = dimensions.reduce((acc, d) => {
        const a = Number(d.area_m2);
        return acc + (Number.isFinite(a) && a > 0 ? a : 0);
      }, 0);
      const response: FacadeResponse = {
        ...prev.response,
        dimensions,
        window_count: dimensions.length,
      };
      // The live app kept the old area when the list emptied; an empty list is 0 m².
      if (sum > 0 || !dimensions.length) response.window_area = sum;
      const next = { ...prev, response };
      resultRef.current = next;
      setResult(next);
      saveQtoFacade(jobId, forPath, next);
    },
    [jobId],
  );

  // Opening a drawing restores its facade result from this session.
  useEffect(() => {
    setLoading(false);
    setRoi(null);
    const stored = path ? loadQtoFacade(jobId, path) : null;
    resultRef.current = stored;
    setResult(stored);
  }, [jobId, path]);

  const analyze = useCallback(async () => {
    if (!jobId || !path) return;
    const last = resultRef.current;
    if (!roi && !last) return;
    const forPath = path;
    if (last && roi) {
      // A box after a run is added as a window.
      if (last.pageNumber !== roi.pageNumber) {
        notify("error", "Draw on the same page as the current analysis.");
        return;
      }
      const r = roi.roi;
      setLoading(true);
      try {
        await postAnalyzeFacadeAdd({
          job_id: jobId,
          file_path: forPath,
          item: {
            x: r.x,
            y: r.y,
            w: r.width,
            h: r.height,
            area_m2: r.width * r.height * FACADE_PIXEL_TO_M * FACADE_PIXEL_TO_M,
          },
        });
        await refresh(forPath);
        if (current.current !== forPath) return;
        setRoi(null);
        // The live app left the card on the previous analysis here; show the windows.
        setLastKind("facade");
        notify("success", "Window added.");
        showResult(true, "add");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not add window.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
      return;
    }
    const box = roi ?? last!;
    setLoading(true);
    try {
      const response = await postAnalyzeFacade({
        job_id: jobId,
        file_path: forPath,
        roi: box.roi,
        confidence,
      });
      if (current.current !== forPath) return;
      if (response.success === false || response.error) {
        notify("error", String(response.error ?? "Facade analysis failed."));
        return;
      }
      const next: FacadeResult = {
        pageNumber: box.pageNumber,
        roi: box.roi,
        response,
      };
      resultRef.current = next;
      setResult(next);
      setRoi(null);
      setLastKind("facade");
      saveQtoFacade(jobId, forPath, next);
      const n = facadeWindowCount(response);
      notify(
        "success",
        n > 0
          ? `Found ${n} window${n === 1 ? "" : "s"}`
          : "No windows detected in region",
      );
      showResult(true);
    } catch {
      if (current.current === forPath)
        notify("error", "Facade analysis failed.");
    } finally {
      if (current.current === forPath) setLoading(false);
    }
  }, [jobId, path, roi, confidence, refresh, notify, setLastKind, showResult]);

  const remove = useCallback(
    async (windowId: string | number) => {
      if (!jobId || !path || loading) return;
      const ok = await confirm({
        title: "Remove window?",
        text: "Remove this window from the facade results?",
        confirmText: "Remove",
      });
      if (!ok) return;
      const forPath = path;
      setLoading(true);
      try {
        await postAnalyzeFacadeRemove({
          job_id: jobId,
          file_path: forPath,
          item_id: String(windowId),
        });
        await refresh(forPath);
        if (current.current === forPath) notify("success", "Window removed.");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not remove window.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [jobId, path, loading, confirm, refresh, notify],
  );

  const clear = useCallback(() => {
    if (jobId && path) clearQtoFacade(jobId, path);
    setRoi(null);
    setResult(null);
    setLoading(false);
  }, [jobId, path]);

  const windowArea = result?.response.window_area;
  return {
    roi,
    setRoi,
    result,
    loading,
    analyze,
    remove,
    clear,
    /** Result card values, as the live app shows them. */
    windowsFound: facadeWindowCount(result?.response ?? null),
    windowAreaText:
      windowArea != null && Number.isFinite(windowArea)
        ? `${windowArea.toFixed(2)} m²`
        : "— m²",
  };
}
