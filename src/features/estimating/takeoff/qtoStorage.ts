import type { AutoCountMatch, AutoCountRoi } from "@/services/autoCountService";
import type { FacadeResponse } from "@/services/facadeAnalyzerService";
import type { RoomFinderResponse } from "@/services/roomFinderService";
import type { WallFinderResponse } from "@/services/wallFinderService";
import type { AnalyzeKind } from "./useAutoCount";

/** A box the user drew, in backend page space, on a 1-based page. */
export type CommittedRoi = { pageNumber: number; roi: AutoCountRoi };

/** The last match result (Auto Count, Search Text or Doors) for a drawing. */
export type MatchResult = CommittedRoi & { matches: AutoCountMatch[] };

/** The last Wall Finder result: the run's region and the backend's answer. */
export type WallResult = CommittedRoi & { response: WallFinderResponse };

/** The last Facade result: the run's region and the backend's answer. */
export type FacadeResult = CommittedRoi & { response: FacadeResponse };

/** The last Room Finder result: the run's region and the backend's answer. */
export type RoomResult = CommittedRoi & { response: RoomFinderResponse };

/** One Floor Area run: the clicked seed and the traced outline, in page units. */
export type FloorExtraction = {
  id: string;
  pageNumber: number;
  seedBackend: { x: number; y: number };
  /** The outline as the API sent it (null when it sent none). */
  polygonRaw?: { x: number; y: number }[];
  areaM2: number;
};

type StoredMatchResult = MatchResult & { v: 1; source?: "searchText" };

// Same session keys as the live app, one per project and drawing.
const key = (prefix: string, jobId: string, path: string) =>
  `${prefix}:v1:${jobId}:${encodeURIComponent(path)}`;
const AUTO_COUNT = "qto-autocount";
const DOOR_FINDER = "qto-doorfinder";
const WALL_FINDER = "qto-wallfinder";
const ROOM_FINDER = "qto-roomfinder";
const FACADE = "qto-facade";
const FLOOR_AREA = "qto-floor-extract";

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

/** A stored { pageNumber, roi, response } result (Facade, Walls, Rooms). */
function loadResponse<T extends object>(
  prefix: string,
  jobId: string,
  path: string,
): (CommittedRoi & { response: T }) | null {
  const p = load(prefix, jobId, path) as
    (Partial<CommittedRoi & { response: T }> & { v?: number }) | null;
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

export function loadQtoWallFinder(
  jobId: string,
  path: string,
): WallResult | null {
  return loadResponse<WallFinderResponse>(WALL_FINDER, jobId, path);
}

export function clearQtoWallFinder(jobId: string, path: string): void {
  remove(WALL_FINDER, jobId, path);
}

export function saveQtoFacade(
  jobId: string,
  path: string,
  data: FacadeResult,
): void {
  save(FACADE, jobId, path, data);
}

export function loadQtoFacade(
  jobId: string,
  path: string,
): FacadeResult | null {
  return loadResponse<FacadeResponse>(FACADE, jobId, path);
}

export function clearQtoFacade(jobId: string, path: string): void {
  remove(FACADE, jobId, path);
}

export function saveQtoRoomFinder(
  jobId: string,
  path: string,
  data: RoomResult,
): void {
  save(ROOM_FINDER, jobId, path, data);
}

export function loadQtoRoomFinder(
  jobId: string,
  path: string,
): RoomResult | null {
  return loadResponse<RoomFinderResponse>(ROOM_FINDER, jobId, path);
}

export function clearQtoRoomFinder(jobId: string, path: string): void {
  remove(ROOM_FINDER, jobId, path);
}

export function saveQtoFloorExtractor(
  jobId: string,
  path: string,
  extractions: FloorExtraction[],
): void {
  save(FLOOR_AREA, jobId, path, { extractions });
}

export function loadQtoFloorExtractor(
  jobId: string,
  path: string,
): FloorExtraction[] {
  const p = load(FLOOR_AREA, jobId, path) as {
    v?: number;
    extractions?: unknown;
  } | null;
  if (!p || p.v !== 1 || !Array.isArray(p.extractions)) return [];
  return (p.extractions as Partial<FloorExtraction>[]).filter(
    (e): e is FloorExtraction =>
      !!e &&
      typeof e.pageNumber === "number" &&
      !!e.seedBackend &&
      Number.isFinite(e.seedBackend.x) &&
      Number.isFinite(e.seedBackend.y),
  );
}

export function clearQtoFloorExtractor(jobId: string, path: string): void {
  remove(FLOOR_AREA, jobId, path);
}

/**
 * Which analysis a reopened drawing counts as the last one, in the live app's
 * order: Search Text, Auto Count, Doors, Facade, Walls, Rooms, Floor Area. Null when nothing is stored.
 */
export function restoredKind(jobId: string, path: string): AnalyzeKind | null {
  const ac = loadQtoAutoCount(jobId, path);
  if (ac) return ac.source === "searchText" ? "searchText" : "autoCount";
  if (loadQtoDoorFinder(jobId, path)) return "doorFinder";
  if (loadQtoFacade(jobId, path)) return "facade";
  if (loadQtoWallFinder(jobId, path)) return "wallFinder";
  if (loadQtoRoomFinder(jobId, path)) return "roomFinder";
  if (loadQtoFloorExtractor(jobId, path).length) return "floorArea";
  return null;
}
