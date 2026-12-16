import type { CommittedRoi, WallResult } from "./qtoStorage";
import { wallSegments } from "./wallSegments";

// Sizes on screen (px), like the live app's wall drawing.
const DOT = 3.5;
const FONT = 12;
const CHIP = 16;
const CHIP_OFFSET = 16;
// The × answers within this radius (px), like the live app.
const HIT = 12;

/**
 * Wall Finder's layer on one page: the region (dashed blue), each wall line
 * (purple) with red end dots and its length, and a red × beside each line to
 * remove it. Drawn in backend units; `k` turns screen px into those units.
 */
export function WallOverlay({
  page,
  k,
  roi,
  result,
  removable,
  onRemove,
  saved,
}: {
  page: number;
  k: number;
  roi: CommittedRoi | null;
  result: WallResult | null;
  removable: boolean;
  onRemove: (id: string | number) => void;
  /**
   * A saved item drawn with the live layers: "plain" without its region or
   * ×, "picked" (tapped in Saved items) with its region, highlighted.
   */
  saved?: "plain" | "picked";
}) {
  const box =
    saved === "plain"
      ? null
      : roi?.pageNumber === page
        ? roi.roi
        : result?.pageNumber === page &&
            result.roi.width > 0 &&
            result.roi.height > 0
          ? result.roi
          : null;
  const lines =
    result?.pageNumber === page
      ? wallSegments(result.response, result.roi)
      : [];
  if (!box && !lines.length) return null;
  const px = k > 0 ? 1 / k : 1;
  return (
    <g className="to-walls" data-emphasis={saved === "picked" || undefined}>
      {box && (
        <rect
          className="to-roi to-roi-wall"
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
        />
      )}
      {lines.map((s, i) => {
        if (![s.x1, s.y1, s.x2, s.y2].every(Number.isFinite)) return null;
        const mx = (s.x1 + s.x2) / 2,
          my = (s.y1 + s.y2) / 2;
        const dx = s.x2 - s.x1,
          dy = s.y2 - s.y1;
        const vertical = Math.abs(dy) >= Math.abs(dx) * 1.1;
        const label =
          s.lengthM > 0 && Number.isFinite(s.lengthM)
            ? `${s.lengthM.toFixed(2)}m`
            : "—";
        const fs = FONT * px;
        const w = (label.length * 0.62 * FONT + 8) * px,
          h = (FONT + 8) * px;
        const len = Math.hypot(dx, dy) || 1;
        const cx = mx + (-dy / len) * CHIP_OFFSET * px,
          cy = my + (dx / len) * CHIP_OFFSET * px,
          arm = CHIP * 0.22 * px;
        const hasId = s.id != null && s.id !== "";
        return (
          <g key={`${i}:${s.id ?? ""}`}>
            <line className="to-wall" x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} />
            <circle className="to-wall-end" cx={s.x1} cy={s.y1} r={DOT * px} />
            <circle className="to-wall-end" cx={s.x2} cy={s.y2} r={DOT * px} />
            <g
              className="to-wall-label"
              transform={`translate(${mx} ${my})${vertical ? " rotate(-90)" : ""}`}
            >
              <rect x={-w / 2} y={-h / 2} width={w} height={h} />
              <text
                fontSize={fs}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {label}
              </text>
            </g>
            {hasId && !saved && (
              <g
                className="to-remove"
                role={removable ? "button" : undefined}
                aria-label={removable ? "Remove wall segment" : undefined}
                tabIndex={removable ? 0 : undefined}
                data-removable={removable}
                onPointerDown={(e) => {
                  if (removable) e.stopPropagation();
                }}
                onClick={(e) => {
                  if (!removable) return;
                  e.stopPropagation();
                  onRemove(s.id!);
                }}
                onKeyDown={(e) => {
                  if (!removable || (e.key !== "Enter" && e.key !== " "))
                    return;
                  e.preventDefault();
                  onRemove(s.id!);
                }}
              >
                <circle
                  className="to-remove-hit"
                  cx={cx}
                  cy={cy}
                  r={HIT * px}
                />
                <circle cx={cx} cy={cy} r={(CHIP / 2 + 1) * px} />
                <path
                  d={`M${cx - arm} ${cy - arm}L${cx + arm} ${cy + arm}M${cx + arm} ${cy - arm}L${cx - arm} ${cy + arm}`}
                />
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
