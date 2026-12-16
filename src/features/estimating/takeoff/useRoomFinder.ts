import { useCallback, useEffect, useRef, useState } from "react";
import {
  ROOM_PIXEL_TO_M,
  getAnalyzeRoomsRooms,
  postAnalyzeRooms,
  postAnalyzeRoomsAdd,
  postAnalyzeRoomsRemove,
} from "@/services/roomFinderService";
import {
  clearQtoRoomFinder,
  loadQtoRoomFinder,
  restoredKind,
  saveQtoRoomFinder,
  type CommittedRoi,
  type RoomResult,
} from "./qtoStorage";
import { roomRows } from "./roomPolygons";
import type { AnalyzeKind, Confirm, Notify } from "./useAutoCount";
import type { ResultForm } from "./useSavedItems";

/**
 * Room Finder, as in the live app: box a region, Find Rooms fills each room
 * with its own colour and area. After a run a box becomes "Add room" (the box
 * itself as a room); the × beside a room's area removes it. The last result is
 * kept per drawing for the browser session.
 */
export function useRoomFinder({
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
  const [result, setResult] = useState<RoomResult | null>(null);
  const [loading, setLoading] = useState(false);
  const current = useRef(path);
  current.current = path;
  const resultRef = useRef(result);
  resultRef.current = result;

  const refresh = useCallback(
    async (forPath: string) => {
      const response = await getAnalyzeRoomsRooms({
        job_id: jobId,
        file_path: forPath,
      });
      if (current.current !== forPath || !resultRef.current) return;
      const next = { ...resultRef.current, response };
      resultRef.current = next;
      setResult(next);
      saveQtoRoomFinder(jobId, forPath, next);
    },
    [jobId],
  );

  // Opening a drawing restores its rooms; when rooms were the last analysis
  // they are re-read from the server, like the live app.
  useEffect(() => {
    setLoading(false);
    setRoi(null);
    const stored = path ? loadQtoRoomFinder(jobId, path) : null;
    resultRef.current = stored;
    setResult(stored);
    if (stored && restoredKind(jobId, path) === "roomFinder")
      refresh(path).catch(() => {
        /* keep the stored rooms */
      });
  }, [jobId, path]);

  const analyze = useCallback(async () => {
    if (!jobId || !path) return;
    const last = resultRef.current;
    if (!roi && !last) return;
    const forPath = path;
    if (last && roi) {
      // A box after a run is added as a room of its own.
      if (last.pageNumber !== roi.pageNumber) {
        notify("error", "Draw on the same page as the current analysis.");
        return;
      }
      const r = roi.roi;
      if (r.width <= 0 || r.height <= 0) {
        notify("error", "Selection is too small.");
        return;
      }
      setLoading(true);
      try {
        await postAnalyzeRoomsAdd({
          job_id: jobId,
          file_path: forPath,
          item: {
            polygon: [
              { x: r.x, y: r.y },
              { x: r.x + r.width, y: r.y },
              { x: r.x + r.width, y: r.y + r.height },
              { x: r.x, y: r.y + r.height },
            ],
            center: { x: r.x + r.width / 2, y: r.y + r.height / 2 },
            area_m2: r.width * r.height * ROOM_PIXEL_TO_M * ROOM_PIXEL_TO_M,
          },
        });
        await refresh(forPath);
        if (current.current !== forPath) return;
        setRoi(null);
        setLastKind("roomFinder");
        notify("success", "Room added.");
        showResult(true, "add");
      } catch {
        if (current.current === forPath) notify("error", "Could not add room.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
      return;
    }
    const box = roi ?? last!;
    setLoading(true);
    try {
      const response = await postAnalyzeRooms({
        job_id: jobId,
        file_path: forPath,
        roi: box.roi,
        confidence,
      });
      if (current.current !== forPath) return;
      const next: RoomResult = {
        pageNumber: box.pageNumber,
        roi: box.roi,
        response,
      };
      resultRef.current = next;
      setResult(next);
      setRoi(null);
      setLastKind("roomFinder");
      saveQtoRoomFinder(jobId, forPath, next);
      const n = response.total_rooms ?? roomRows(response).length;
      notify(
        "success",
        response.success === false
          ? "Room analysis completed with issues."
          : n > 0
            ? `Found ${n} room${n === 1 ? "" : "s"}`
            : "No rooms found in region",
      );
      showResult(true);
    } catch {
      if (current.current === forPath) notify("error", "Room finder failed.");
    } finally {
      if (current.current === forPath) setLoading(false);
    }
  }, [jobId, path, roi, confidence, refresh, notify, setLastKind, showResult]);

  const remove = useCallback(
    async (roomId: string | number) => {
      if (!jobId || !path || loading) return;
      const ok = await confirm({
        title: "Remove room?",
        text: "This room polygon will be removed from the list.",
        confirmText: "Remove",
      });
      if (!ok) return;
      const forPath = path;
      setLoading(true);
      try {
        await postAnalyzeRoomsRemove({
          job_id: jobId,
          file_path: forPath,
          item_id: String(roomId),
        });
        await refresh(forPath);
        if (current.current === forPath) notify("success", "Room removed.");
      } catch {
        if (current.current === forPath)
          notify("error", "Could not remove room.");
      } finally {
        if (current.current === forPath) setLoading(false);
      }
    },
    [jobId, path, loading, confirm, refresh, notify],
  );

  const clear = useCallback(() => {
    if (jobId && path) clearQtoRoomFinder(jobId, path);
    setRoi(null);
    setResult(null);
    setLoading(false);
  }, [jobId, path]);

  const response = result?.response;
  const totalArea = response?.total_area_m2;
  return {
    roi,
    setRoi,
    result,
    loading,
    analyze,
    remove,
    clear,
    /** Result card values, as the live app shows them. */
    roomsFound: response
      ? Number.isFinite(response.total_rooms)
        ? Number(response.total_rooms)
        : roomRows(response).length
      : 0,
    totalAreaText:
      totalArea != null && Number.isFinite(totalArea)
        ? `${totalArea.toFixed(2)} m²`
        : "— m²",
  };
}
