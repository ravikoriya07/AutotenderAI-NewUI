import type { FacadeResponse } from "@/services/facadeAnalyzerService";
import type { RoomFinderResponse } from "@/services/roomFinderService";
import type { WallFinderResponse } from "@/services/wallFinderService";
import type { FloorExtraction, MatchResult } from "./qtoStorage";
import type { CommittedRoi } from "./qtoStorage";

/** What a saved item holds, in the live app's format (kept for its JSON export). */
export type SavedKind = "matches" | "walls" | "rooms" | "floor" | "facade";
type ResponseSnapshot<T> = CommittedRoi & { response: T };

export type SavedObject = {
  v: 1;
  id: string;
  objectId: string;
  objectName: string;
  /** Matches, total walls, total rooms, windows, or floor regions. */
  count: number;
  savedAt: number;
  /** Absent for a count (Auto Count, Search Text, Doors), like the live app. */
  analysisKind?: Exclude<SavedKind, "matches">;
  totalWallLengthM?: number;
  /** Rooms: their combined area; floor: the sum of its regions (m²). */
  totalAreaM2?: number;
  canvasSnapshot:
    | MatchResult
    | ResponseSnapshot<WallFinderResponse>
    | ResponseSnapshot<RoomFinderResponse>
    | ResponseSnapshot<FacadeResponse>
    | { extractions: FloorExtraction[] };
};

export const savedKind = (o: SavedObject): SavedKind =>
  o.analysisKind ?? "matches";

// Same browser key as the live app: kept per project and drawing, across sessions.
const key = (jobId: string, path: string) =>
  `qto-saved-objects:v1:${jobId}:${encodeURIComponent(path)}`;

function isRegion(s: Record<string, unknown>) {
  const roi = s.roi as { x?: unknown } | null;
  return (
    typeof s.pageNumber === "number" &&
    !!roi &&
    typeof roi === "object" &&
    typeof roi.x === "number"
  );
}

/** The live app's check for a stored item. */
function isSavedObject(x: unknown): x is SavedObject {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  const snap = o.canvasSnapshot as Record<string, unknown> | null;
  if (!snap || typeof snap !== "object") return false;
  if (
    o.v !== 1 ||
    typeof o.id !== "string" ||
    typeof o.objectId !== "string" ||
    typeof o.objectName !== "string" ||
    typeof o.count !== "number" ||
    !Number.isFinite(o.count) ||
    typeof o.savedAt !== "number"
  )
    return false;
  if (isRegion(snap) && Array.isArray(snap.matches)) return true;
  const withResponse =
    isRegion(snap) && !!snap.response && typeof snap.response === "object";
  if (
    (o.analysisKind === "walls" ||
      o.analysisKind === "rooms" ||
      o.analysisKind === "facade") &&
    withResponse
  )
    return true;
  return o.analysisKind === "floor" && Array.isArray(snap.extractions);
}

export function loadSavedObjects(jobId: string, path: string): SavedObject[] {
  if (!jobId || !path) return [];
  try {
    const raw = localStorage.getItem(key(jobId, path));
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(list) ? list.filter(isSavedObject) : [];
  } catch {
    return [];
  }
}

export function storeSavedObjects(
  jobId: string,
  path: string,
  list: SavedObject[],
): void {
  try {
    localStorage.setItem(key(jobId, path), JSON.stringify(list));
  } catch {
    /* storage full or blocked */
  }
}

export function clearSavedObjects(jobId: string, path: string): void {
  try {
    localStorage.removeItem(key(jobId, path));
  } catch {
    /* ignore */
  }
}

/** The form's checks, with the live app's messages. */
export function validateObjectForm(objectId: string, objectName: string) {
  const errors: { objectId?: string; objectName?: string } = {};
  const id = objectId.trim(),
    name = objectName.trim();
  if (!id) errors.objectId = "Object ID is required.";
  else if (id.length > 200)
    errors.objectId = "Object ID must be 200 characters or fewer.";
  if (!name) errors.objectName = "Object name is required.";
  else if (name.length > 300)
    errors.objectName = "Object name must be 300 characters or fewer.";
  return errors;
}

/** Download every saved item of the drawing as JSON (live app format and name). */
export function exportSavedObjects(
  jobId: string,
  path: string,
  objects: SavedObject[],
): void {
  const payload = {
    version: 1,
    jobId,
    filePath: path,
    exportedAt: Date.now(),
    objects,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  const safe = jobId.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 32);
  a.href = URL.createObjectURL(blob);
  a.download = `qto-saved-objects-${safe}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const newSavedId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
