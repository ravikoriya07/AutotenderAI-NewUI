import { useCallback, useEffect, useRef, useState } from "react";
import {
  WALL_PIXEL_TO_M,
  getAnalyzeWallsSegments,
  postAnalyzeWalls,
  postAnalyzeWallsAdd,
  postAnalyzeWallsRemove,
} from "@/services/wallFinderService";
import {
  clearQtoWallFinder,
  loadQtoWallFinder,
  restoredKind,
  saveQtoWallFinder,
  type CommittedRoi,
  type WallResult,
} from "./qtoStorage";
import { wallRows } from "./wallSegments";
import type { AnalyzeKind, Confirm, Notify } from "./useAutoCount";
import type { ResultForm } from "./useSavedItems";

type Point = { x: number; y: number };

/**
 * Wall Finder, as in the live app: box a region, Find Walls draws the wall
 * lines with their lengths. After a run, a thin drag adds a wall line at once
 * and a box becomes "Add wall" (its centre line); the × by a line removes it.
 * The last result is kept per drawing for the browser session.
 */
export function useWallFinder({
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
  const [result, setResult] = useState<WallResult | null>(null);
  const [loading, setLoading] = useState(false);
  const current = useRef(path);
  current.current = path;
  const resultRef = useRef(result);
  resultRef.current = result;

  const refresh = useCallback(
    async (forPath: string) => {
      const response = await getAnalyzeWallsSegments({
        job_id: jobId,
        file_path: forPath,
      });
      if (current.current !== forPath || !resultRef.current) return;
      const next = { ...resultRef.current, response };
      resultRef.current = next;
      setResult(next);
      saveQtoWallFinder(jobId, forPath, next);
    },
    [jobId],
  );

  // Opening a drawing restores its walls; when walls were the last analysis
  // they are re-read from the server, like the live app.
  useEffect(() => {
    setLoading(false);
    setRoi(null);
    const stored = path ? loadQtoWallFinder(jobId, path) : null;
    resultRef.current = stored;
    setResult(stored);
    if (stored && restoredKind(jobId, path) === "wallFinder")
      refresh(path).catch(() => {
        /* keep the stored walls */
      });
  }, [jobId, path]);

  /** Sends one hand-drawn wall line and re-reads the walls. */
  const addLine = useCallback(
    async (forPath: string, start: Point, end: Point) => {
      const length_m =
        Math.hypot(end.x - start.x, end.y - start.y) * WALL_PIXEL_TO_M;
      await postAnalyzeWallsAdd({
        job_id: jobId,
        file_path: forPath,
        item: { start, end, length_m },
      });
      await refresh(forPath);
    },
    [jobId, refresh],
  );

  /** A thin drag after a run: add that line straight away (no panel). */
  const drawLine = useCallback(
    async (pageNumber: number, start: Point, end: Point) => {
      const last = resultRef.current;
      if (!jobId || !path || !last) return;
      if (last.pageNumber !== pageNumber) {
        notify("error", "Draw on the same page as the wall analysis.");
        return;
      }
      const a = { x: Math.round(start.x), y: Math.round(start.y) };
      const b = { x: Math.round(end.x), y: Math.round(end.y) };
      if (Math.hypot(b.x - a.x, b.y - a.y) * WALL_PIXEL_TO_M < 0.0001) {
        notify("error", "Line is too short.");
        return;
      }
      const forPath = path;
      setLoading(true);
      try {
        await addLine(forPath, a, b);
        if (current.current === forPath)
          notify("success", "Wall segment added.");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not add wall segment.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [jobId, path, addLine, notify],
  );

  const analyze = useCallback(async () => {
    if (!jobId || !path) return;
    const last = resultRef.current;
    if (!roi && !last) return;
    const forPath = path;
    if (last && roi) {
      // A box after a run adds its centre line as a wall.
      if (last.pageNumber !== roi.pageNumber) {
        notify("error", "Draw on the same page as the current analysis.");
        return;
      }
      const r = roi.roi;
      if (r.width <= 0 || r.height <= 0) {
        notify("error", "Selection is too small.");
        return;
      }
      const midX = r.x + r.width / 2,
        midY = r.y + r.height / 2;
      const [start, end] =
        r.width >= r.height
          ? [
              { x: r.x, y: midY },
              { x: r.x + r.width, y: midY },
            ]
          : [
              { x: midX, y: r.y },
              { x: midX, y: r.y + r.height },
            ];
      setLoading(true);
      try {
        await addLine(forPath, start, end);
        if (current.current !== forPath) return;
        setRoi(null);
        setLastKind("wallFinder");
        notify("success", "Wall segment added.");
        showResult(true, "add");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not add wall segment.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
      return;
    }
    const box = roi ?? last!;
    setLoading(true);
    try {
      const response = await postAnalyzeWalls({
        job_id: jobId,
        file_path: forPath,
        roi: box.roi,
        confidence,
      });
      if (current.current !== forPath) return;
      const next: WallResult = {
        pageNumber: box.pageNumber,
        roi: box.roi,
        response,
      };
      resultRef.current = next;
      setResult(next);
      setRoi(null);
      setLastKind("wallFinder");
      saveQtoWallFinder(jobId, forPath, next);
      const n = response.total_walls ?? wallRows(response).length;
      notify(
        "success",
        response.success === false
          ? "Wall analysis completed with issues."
          : n > 0
            ? `Found ${n} wall segment${n === 1 ? "" : "s"}`
            : "No walls found in region",
      );
      showResult(true);
    } catch {
      if (current.current === forPath) notify("error", "Wall finder failed.");
    } finally {
      if (current.current === forPath) setLoading(false);
    }
  }, [jobId, path, roi, confidence, addLine, notify, setLastKind, showResult]);

  const remove = useCallback(
    async (segmentId: string | number) => {
      if (!jobId || !path || loading) return;
      const ok = await confirm({
        title: "Remove wall segment?",
        text: "This line will be removed from the wall list.",
        confirmText: "Remove",
      });
      if (!ok) return;
      const forPath = path;
      setLoading(true);
      try {
        await postAnalyzeWallsRemove({
          job_id: jobId,
          file_path: forPath,
          item_id: String(segmentId),
        });
        await refresh(forPath);
        if (current.current === forPath)
          notify("success", "Wall segment removed.");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not remove wall segment.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [jobId, path, loading, confirm, refresh, notify],
  );

  const clear = useCallback(() => {
    if (jobId && path) clearQtoWallFinder(jobId, path);
    setRoi(null);
    setResult(null);
    setLoading(false);
  }, [jobId, path]);

  const response = result?.response;
  const totalLength = response?.total_length_m;
  return {
    roi,
    setRoi,
    result,
    loading,
    analyze,
    drawLine,
    remove,
    clear,
    /** Result card values, as the live app shows them. */
    totalLengthText:
      totalLength != null && Number.isFinite(totalLength)
        ? `${totalLength.toFixed(2)} m`
        : "—",
    totalWalls: response
      ? Number.isFinite(response.total_walls)
        ? Number(response.total_walls)
        : wallRows(response).length
      : 0,
  };
}
