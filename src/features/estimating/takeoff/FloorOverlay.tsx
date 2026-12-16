import type { FloorExtraction } from "./qtoStorage";
import { floorOutline } from "./floorPolygon";
import type { FloorSeed } from "./useFloorArea";

// Sizes on screen (px), like the live app's floor drawing.
const FONT = 13;
const ARM = 14;
const NO_OUTLINE_RADIUS = 22;

/**
 * Floor Area's layer on one page: each traced room in green with its area at
 * the seed, and a red cross at every seed (the pending one too). Drawn in
 * backend units; `k` turns screen px into those units.
 */
export function FloorOverlay({
  page,
  k,
  extractions,
  seed,
  picked,
}: {
  page: number;
  k: number;
  extractions: FloorExtraction[];
  seed: FloorSeed | null;
  /** A saved item tapped in Saved items: highlighted. */
  picked?: boolean;
}) {
  const regions = (Array.isArray(extractions) ? extractions : []).filter(
    (e) =>
      e?.pageNumber === page &&
      Number.isFinite(e.seedBackend?.x) &&
      Number.isFinite(e.seedBackend?.y),
  );
  const seeds = regions.map((e) => e.seedBackend);
  if (seed?.pageNumber === page) seeds.push(seed);
  if (!seeds.length) return null;
  const px = k > 0 ? 1 / k : 1;
  return (
    <g className="to-floor" data-emphasis={picked || undefined}>
      {regions.map((e) => {
        const s = e.seedBackend;
        const outline =
          Array.isArray(e.polygonRaw) && e.polygonRaw.length >= 3
            ? floorOutline(e.polygonRaw, s)
            : null;
        const label = `${(Number.isFinite(e.areaM2) ? e.areaM2 : 0).toFixed(1)}m²`;
        const tw = label.length * 0.6 * FONT;
        return (
          <g key={e.id}>
            {outline ? (
              <polygon
                className="to-floor-region"
                points={outline.map((p) => `${p.x},${p.y}`).join(" ")}
              />
            ) : (
              <circle
                className="to-floor-region"
                cx={s.x}
                cy={s.y}
                r={NO_OUTLINE_RADIUS * px}
              />
            )}
            <rect
              className="to-floor-label"
              x={s.x - (tw / 2 + 4) * px}
              y={s.y - 10 * px}
              width={(tw + 8) * px}
              height={18 * px}
            />
            <text
              className="to-floor-area"
              x={s.x}
              y={s.y}
              fontSize={FONT * px}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {label}
            </text>
          </g>
        );
      })}
      {seeds.map((s, i) => (
        <path
          key={i}
          className="to-floor-seed"
          d={`M${s.x - ARM * px} ${s.y}H${s.x + ARM * px}M${s.x} ${s.y - ARM * px}V${s.y + ARM * px}`}
        />
      ))}
    </g>
  );
}
