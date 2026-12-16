import type {
  FacadeDimension,
  FacadeResponse,
} from "@/services/facadeAnalyzerService";

/** One window box in backend page units, with its tag number and remove id. */
export type FacadeWindow = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The number shown on the box: the API's numeric id, else its place in the list. */
  tag: number;
  /** For /analyze_facade/remove: item_id, else id. */
  id?: string | number;
};

/**
 * The windows to draw. The live app reads `dimensions` as page coordinates
 * (its "previewGlobal" mapping) and skips boxes without a size.
 */
export function facadeWindows(response: FacadeResponse | null): FacadeWindow[] {
  const rows = response?.dimensions;
  if (!Array.isArray(rows)) return [];
  const out: FacadeWindow[] = [];
  for (const d of rows as FacadeDimension[]) {
    if (!d || typeof d !== "object") continue;
    const x = Number(d.x),
      y = Number(d.y),
      w = Number(d.w ?? d.width),
      h = Number(d.h ?? d.height);
    if (d.x == null || d.y == null || (d.w ?? d.width) == null) continue;
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
    const id =
      typeof d.item_id === "string" && d.item_id.trim()
        ? d.item_id.trim()
        : typeof d.id === "string" && d.id.trim()
          ? d.id.trim()
          : typeof d.id === "number" && Number.isFinite(d.id)
            ? d.id
            : undefined;
    const tag =
      typeof d.id === "number" && Number.isFinite(d.id) ? d.id : out.length + 1;
    out.push({ x, y, w, h, tag, id });
  }
  return out;
}

/** The result card's window count, like the live app. */
export function facadeWindowCount(response: FacadeResponse | null): number {
  if (!response) return 0;
  return response.window_count ?? response.dimensions?.length ?? 0;
}
