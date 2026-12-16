import { useCallback, useEffect, useRef, useState } from "react";
import { postExtractFloor } from "@/services/floorExtractorService";
import {
  clearQtoFloorExtractor,
  loadQtoFloorExtractor,
  saveQtoFloorExtractor,
  type FloorExtraction,
} from "./qtoStorage";
import { floorPoints } from "./floorPolygon";
import type { AnalyzeKind, Notify } from "./useAutoCount";
import type { ResultForm } from "./useSavedItems";

type Point = { x: number; y: number };
export type FloorSeed = Point & { pageNumber: number };

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/**
 * Floor Area, as in the live app: click inside a room to set a seed (red
 * cross), Calculate Area traces that room and adds it (green, with its
 * area). Every run is kept, on any page, for the browser session.
 */
export function useFloorArea({
  jobId,
  path,
  setLastKind,
  notify,
  showResult,
}: {
  jobId: string;
  path: string;
  setLastKind: (kind: AnalyzeKind) => void;
  notify: Notify;
  showResult: (scroll: boolean, form?: ResultForm) => void;
}) {
  const [seed, setSeed] = useState<FloorSeed | null>(null);
  const [extractions, setExtractions] = useState<FloorExtraction[]>([]);
  const [loading, setLoading] = useState(false);
  const current = useRef(path);
  current.current = path;
  const listRef = useRef(extractions);
  listRef.current = extractions;

  // Opening a drawing brings back its floor areas from this session.
  useEffect(() => {
    setLoading(false);
    setSeed(null);
    const stored = path ? loadQtoFloorExtractor(jobId, path) : [];
    listRef.current = stored;
    setExtractions(stored);
  }, [jobId, path]);

  const extract = useCallback(async () => {
    if (!jobId || !path) return;
    if (!seed) {
      notify(
        "error",
        "Click inside a room on the drawing to set a seed point.",
      );
      return;
    }
    const forPath = path;
    setLoading(true);
    try {
      const res = await postExtractFloor({
        job_id: jobId,
        file_path: forPath,
        seed: { x: seed.x, y: seed.y },
      });
      if (current.current !== forPath) return;
      if (res.success === false || res.error) {
        notify("error", String(res.error ?? "Floor extraction failed."));
        return;
      }
      const area = Number(res.new_area ?? 0);
      const pts = floorPoints(
        res.new_polygon ?? res.polygon ?? res.current_polygon,
      );
      const extraction: FloorExtraction = {
        id: newId(),
        pageNumber: seed.pageNumber,
        seedBackend: { x: seed.x, y: seed.y },
        ...(pts ? { polygonRaw: pts } : {}),
        areaM2: Number.isFinite(area) ? area : 0,
      };
      const next = [...listRef.current, extraction];
      listRef.current = next;
      setExtractions(next);
      saveQtoFloorExtractor(jobId, forPath, next);
      setSeed(null);
      setLastKind("floorArea");
      notify(
        "success",
        Number.isFinite(area) && area > 0
          ? `Floor area: ${area.toFixed(2)} m²`
          : "Floor extraction completed.",
      );
      showResult(true, "floor");
    } catch {
      if (current.current === forPath)
        notify("error", "Floor extraction failed.");
    } finally {
      if (current.current === forPath) setLoading(false);
    }
  }, [jobId, path, seed, notify, setLastKind, showResult]);

  const clear = useCallback(() => {
    if (jobId && path) clearQtoFloorExtractor(jobId, path);
    setSeed(null);
    setExtractions([]);
    setLoading(false);
  }, [jobId, path]);

  // The card shows the newest run's area, like the live app.
  const last = extractions[extractions.length - 1];
  return {
    seed,
    setSeed,
    extractions,
    loading,
    extract,
    clear,
    areaText:
      last && Number.isFinite(last.areaM2)
        ? `${last.areaM2.toFixed(2)} m²`
        : "— m²",
  };
}
