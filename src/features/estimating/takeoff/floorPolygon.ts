type Point = { x: number; y: number };

/** The backend's floor raster is drawn at 2× the page units it takes seeds in. */
const ANALYSIS_TO_PAGE = 0.5;

/** `[[x, y], …]` or `{ x, y }[]` → points; null under 3 valid points (live app). */
export function floorPoints(raw: unknown): Point[] | null {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const pts: Point[] = [];
  for (const p of raw) {
    let x = NaN,
      y = NaN;
    if (Array.isArray(p) && p.length >= 2) {
      x = Number(p[0]);
      y = Number(p[1]);
    } else if (p && typeof p === "object") {
      const o = p as Record<string, unknown>;
      x = Number(o.x);
      y = Number(o.y);
    }
    if (Number.isFinite(x) && Number.isFinite(y)) pts.push({ x, y });
  }
  return pts.length >= 3 ? pts : null;
}

function contains(poly: Point[], { x, y }: Point): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y + Number.EPSILON) + a.x
    )
      inside = !inside;
  }
  return inside;
}

/**
 * The outline in page units. The backend may answer in page units or in its
 * 2× raster; like the live app, use the reading that holds the seed, else the
 * one whose centre is nearest the seed.
 */
export function floorOutline(pts: Point[], seed: Point): Point[] {
  const half = pts.map((p) => ({
    x: p.x * ANALYSIS_TO_PAGE,
    y: p.y * ANALYSIS_TO_PAGE,
  }));
  const options = [pts, half];
  const hit = options.find((c) => contains(c, seed));
  if (hit) return hit;
  const dist = (c: Point[]) => {
    const cx = c.reduce((s, p) => s + p.x, 0) / c.length,
      cy = c.reduce((s, p) => s + p.y, 0) / c.length;
    return (cx - seed.x) ** 2 + (cy - seed.y) ** 2;
  };
  return dist(half) < dist(pts) ? half : pts;
}
