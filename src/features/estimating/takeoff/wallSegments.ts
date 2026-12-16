import type { AutoCountRoi } from "@/services/autoCountService";
import type { WallFinderResponse } from "@/services/wallFinderService";

/** One wall line in backend page units. */
export type WallSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lengthM: number;
  id?: string | number;
};

function point(p: unknown): [number, number] | null {
  if (Array.isArray(p) && p.length >= 2) {
    const a = Number(p[0]),
      b = Number(p[1]);
    return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
  }
  if (p && typeof p === "object") {
    const o = p as Record<string, unknown>;
    const a = Number(o.x ?? o.X),
      b = Number(o.y ?? o.Y);
    return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
  }
  return null;
}

/** The segment rows, from whichever key this backend version used (like the live app). */
export function wallRows(response: WallFinderResponse | null): unknown[] {
  if (!response) return [];
  const r = response as Record<string, unknown>;
  const data = r.data as Record<string, unknown> | undefined;
  const nests = [
    r.segments,
    r.dimensions,
    r.wall_segments,
    r.walls,
    r.Segments,
    r.Dimensions,
    data && typeof data === "object"
      ? (data.segments ?? data.dimensions)
      : null,
  ];
  for (const c of nests) if (Array.isArray(c) && c.length > 0) return c;
  return [];
}

/**
 * Wall lines in page units. Lines that all fit inside the region's size are
 * taken as region-relative and moved onto the page, as the live app does.
 */
export function wallSegments(
  response: WallFinderResponse | null,
  roi: AutoCountRoi | null,
): WallSegment[] {
  const list: WallSegment[] = [];
  for (const raw of wallRows(response)) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const a = point(o.start ?? o.Start ?? o.from ?? o.From ?? o.a);
    const b = point(o.end ?? o.End ?? o.to ?? o.To ?? o.b);
    if (!a || !b) continue;
    const len = Number(o.length_m ?? o.lengthM ?? o.length);
    const id = o.id ?? o.item_id ?? o.ItemId ?? o._id;
    list.push({
      x1: a[0],
      y1: a[1],
      x2: b[0],
      y2: b[1],
      lengthM: Number.isFinite(len) ? len : 0,
      id:
        id != null && String(id).trim() !== ""
          ? typeof id === "number"
            ? id
            : String(id)
          : undefined,
    });
  }
  if (roi && roi.width > 0 && roi.height > 0 && list.length) {
    const slack = 3;
    const local = list.every((s) =>
      [
        [s.x1, s.y1],
        [s.x2, s.y2],
      ].every(
        ([x, y]) =>
          x >= -slack &&
          y >= -slack &&
          x <= roi.width + slack &&
          y <= roi.height + slack,
      ),
    );
    if (local)
      return list.map((s) => ({
        ...s,
        x1: s.x1 + roi.x,
        y1: s.y1 + roi.y,
        x2: s.x2 + roi.x,
        y2: s.y2 + roi.y,
      }));
  }
  return list;
}
