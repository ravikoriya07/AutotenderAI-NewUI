import {
  ROOM_PIXEL_TO_M,
  type RoomFinderResponse,
} from "@/services/roomFinderService";

type Point = { x: number; y: number };

/** One room in backend page units (already page-wide, never ROI-local). */
export type RoomPolygon = {
  points: Point[];
  center: Point;
  areaM2: number;
  id?: string | number;
};

/** The room rows, from whichever key this backend version used (like the live app). */
export function roomRows(response: RoomFinderResponse | null): unknown[] {
  if (!response) return [];
  const r = response as Record<string, unknown>;
  for (const c of [r.rooms, r.dimensions, r.Rooms, r.room_list])
    if (Array.isArray(c) && c.length > 0) return c;
  return [];
}

function point(p: unknown): Point | null {
  if (!p || typeof p !== "object") return null;
  const o = p as Record<string, unknown>;
  const x = Number(o.x ?? o.X),
    y = Number(o.y ?? o.Y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/** Room area from the API row, trying the live app's key list. */
function rowArea(o: Record<string, unknown>): number | null {
  for (const k of [
    "area_m2",
    "areaM2",
    "area",
    "Area_m2",
    "room_area_m2",
    "total_area_m2",
  ]) {
    const v = o[k];
    if (v == null) continue;
    const n = typeof v === "string" ? parseFloat(v.trim()) : Number(v);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return null;
}

/** Shoelace area in backend units². */
function shoelace(pts: Point[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * Rooms to draw: polygons with 3+ valid points, the API centre (else the
 * points' average) and the API area (else the polygon's own), like the live app.
 */
export function roomPolygons(
  response: RoomFinderResponse | null,
): RoomPolygon[] {
  const out: RoomPolygon[] = [];
  for (const row of roomRows(response)) {
    if (!row || typeof row !== "object") continue;
    const o = row as Record<string, unknown>;
    if (!Array.isArray(o.polygon) || o.polygon.length < 3) continue;
    const points = o.polygon.map(point).filter((p): p is Point => p != null);
    if (points.length < 3) continue;
    const c = o.center as Partial<Point> | undefined;
    const center =
      c && Number.isFinite(c.x) && Number.isFinite(c.y)
        ? { x: Number(c.x), y: Number(c.y) }
        : {
            x: points.reduce((s, p) => s + p.x, 0) / points.length,
            y: points.reduce((s, p) => s + p.y, 0) / points.length,
          };
    const api = rowArea(o);
    let areaM2 =
      api != null && api > 0
        ? api
        : shoelace(points) * ROOM_PIXEL_TO_M * ROOM_PIXEL_TO_M;
    if (!Number.isFinite(areaM2) || areaM2 < 0) areaM2 = 0;
    const idRaw = o.id ?? o.item_id ?? o.ItemId ?? o._id;
    const id =
      idRaw != null && String(idRaw).trim() !== ""
        ? typeof idRaw === "number"
          ? idRaw
          : String(idRaw)
        : undefined;
    out.push({ points, center, areaM2, id });
  }
  return out;
}
