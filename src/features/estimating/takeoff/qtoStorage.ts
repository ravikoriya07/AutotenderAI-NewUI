import type { AutoCountMatch, AutoCountRoi } from "@/services/autoCountService";
import type { WallFinderResponse } from "@/services/wallFinderService";
import type { AnalyzeKind } from "./useAutoCount";

/** A box the user drew, in backend page space, on a 1-based page. */
export type CommittedRoi = { pageNumber: number; roi: AutoCountRoi };

/** The last match result (Auto Count, Search Text or Doors) for a drawing. */
export type MatchResult = CommittedRoi & { matches: AutoCountMatch[] };

/** The last Wall Finder result: the run's region and the backend's answer. */
export type WallResult = CommittedRoi & { response: WallFinderResponse };

type StoredMatchResult = MatchResult & { v: 1; source?: "searchText" };

// Same session keys as the live app, one per project and drawing.
const key = (prefix: string, jobId: string, path: string) =>
  `${prefix}:v1:${jobId}:${encodeURIComponent(path)}`;
const AUTO_COUNT = "qto-autocount";
const DOOR_FINDER = "qto-doorfinder";
const WALL_FINDER = "qto-wallfinder";

function save(prefix: string, jobId: string, path: string, data: object) {
  try {
    sessionStorage.setItem(
      key(prefix, jobId, path),
      JSON.stringify({ v: 1, ...data }),
    );
  } catch {
    /* storage full or blocked */
  }
}
function load(prefix: string, jobId: string, path: string) {
  if (!jobId || !path) return null;
  try {
    const raw = sessionStorage.getItem(key(prefix, jobId, path));
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}
function remove(prefix: string, jobId: string, path: string) {
  try {
    sessionStorage.removeItem(key(prefix, jobId, path));
  } catch {
    /* ignore */
  }
}
function asMatchResult(raw: unknown): StoredMatchResult | null {
  const p = raw as Partial<StoredMatchResult> | null;
  if (
    !p ||
    p.v !== 1 ||
    typeof p.pageNumber !== "number" ||
    !p.roi ||
    !Array.isArray(p.matches)
  )
    return null;
  return p as StoredMatchResult;
}

export function saveQtoAutoCount(
  jobId: string,
  path: string,
  data: MatchResult,
  source?: "searchText",
): void {
  save(AUTO_COUNT, jobId, path, { ...data, ...(source ? { source } : {}) });
}

export function loadQtoAutoCount(
  jobId: string,
  path: string,
): (MatchResult & { source?: "searchText" }) | null {
  const p = asMatchResult(load(AUTO_COUNT, jobId, path));
  if (!p) return null;
  return {
    pageNumber: p.pageNumber,
    roi: p.roi,
    matches: p.matches,
    ...(p.source === "searchText" ? { source: p.source } : {}),
  };
}

export function clearQtoAutoCount(jobId: string, path: string): void {
  remove(AUTO_COUNT, jobId, path);
}

export function saveQtoDoorFinder(
  jobId: string,
  path: string,
  data: MatchResult,
): void {
  save(DOOR_FINDER, jobId, path, data);
}

export function loadQtoDoorFinder(
  jobId: string,
  path: string,
): MatchResult | null {
  const p = asMatchResult(load(DOOR_FINDER, jobId, path));
  return p && { pageNumber: p.pageNumber, roi: p.roi, matches: p.matches };
}

export function clearQtoDoorFinder(jobId: string, path: string): void {
  remove(DOOR_FINDER, jobId, path);
}

export function saveQtoWallFinder(
  jobId: string,
  path: string,
  data: WallResult,
): void {
  save(WALL_FINDER, jobId, path, data);
}

export function loadQtoWallFinder(
  jobId: string,
  path: string,
): WallResult | null {
  const p = load(WALL_FINDER, jobId, path) as
    (Partial<WallResult> & { v?: number }) | null;
  if (
    !p ||
    p.v !== 1 ||
    typeof p.pageNumber !== "number" ||
    !p.roi ||
    !p.response ||
    typeof p.response !== "object"
  )
    return null;
  return { pageNumber: p.pageNumber, roi: p.roi, response: p.response };
}

export function clearQtoWallFinder(jobId: string, path: string): void {
  remove(WALL_FINDER, jobId, path);
}

/**
 * Which analysis a reopened drawing counts as the last one, in the live app's
 * order: Search Text, Auto Count, Doors, (Facade), Walls. Null when nothing is stored.
 */
export function restoredKind(jobId: string, path: string): AnalyzeKind | null {
  const ac = loadQtoAutoCount(jobId, path);
  if (ac) return ac.source === "searchText" ? "searchText" : "autoCount";
  if (loadQtoDoorFinder(jobId, path)) return "doorFinder";
  if (loadQtoWallFinder(jobId, path)) return "wallFinder";
  return null;
}
