import type { CommittedRoi, FacadeResult } from "./qtoStorage";
import { facadeWindows } from "./facadeWindows";

// Sizes on screen (px), like the live app's facade drawing.
const FONT = 14;

/**
 * Facade's layer on one page: the region (dashed green), each window (green)
 * with its number at the top right, and a red × at the bottom left to remove
 * it. Drawn in backend units; `k` turns screen px into those units.
 */
export function FacadeOverlay({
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
  result: FacadeResult | null;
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
  const windows =
    result?.pageNumber === page ? facadeWindows(result.response) : [];
  if (!box && !windows.length) return null;
  const px = k > 0 ? 1 / k : 1;
  return (
    <g className="to-facade" data-emphasis={saved === "picked" || undefined}>
      {box && (
        <rect
          className="to-roi to-roi-facade"
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
        />
      )}
      {windows.map((w, i) => {
        const label = String(w.tag);
        const tw = label.length * 0.6 * FONT;
        // Old: the tag ends 4 px inside the right edge, the text 4 px inside the tag.
        const right = w.x + w.w - 4 * px;
        // On-screen size of the window, for the × size (14–20 px, inside the corner).
        const mw = w.w * k,
          mh = w.h * k;
        const side = Math.max(
          14,
          Math.min(20, Math.min(mw, mh) * 0.35, mw * 0.45),
        );
        const pad = Math.min(3, mw * 0.04);
        const cx = w.x + (pad + side / 2) * px,
          cy = w.y + w.h - (pad + side / 2) * px,
          arm = side * 0.22 * px;
        const hasId = w.id != null && w.id !== "";
        return (
          <g key={`${i}:${w.id ?? ""}`}>
            <rect
              className="to-facade-window"
              x={w.x}
              y={w.y}
              width={w.w}
              height={w.h}
            />
            <rect
              className="to-facade-tag"
              x={right - (tw + 8) * px}
              y={w.y + 3 * px}
              width={(tw + 8) * px}
              height={FONT * 1.1 * px}
            />
            <text
              className="to-facade-num"
              x={right - 4 * px}
              y={w.y + (3 + FONT * 0.55) * px}
              fontSize={FONT * px}
              textAnchor="end"
              dominantBaseline="central"
            >
              {label}
            </text>
            {hasId && !saved && (
              <g
                className="to-remove"
                role={removable ? "button" : undefined}
                aria-label={removable ? "Remove window" : undefined}
                tabIndex={removable ? 0 : undefined}
                data-removable={removable}
                onPointerDown={(e) => {
                  if (removable) e.stopPropagation();
                }}
                onClick={(e) => {
                  if (!removable) return;
                  e.stopPropagation();
                  onRemove(w.id!);
                }}
                onKeyDown={(e) => {
                  if (!removable || (e.key !== "Enter" && e.key !== " "))
                    return;
                  e.preventDefault();
                  onRemove(w.id!);
                }}
              >
                {/* The × answers a little outside its circle (live app). */}
                <circle
                  className="to-remove-hit"
                  cx={cx}
                  cy={cy}
                  r={(side / 2 + 2) * px}
                />
                <circle cx={cx} cy={cy} r={(side / 2 + 1) * px} />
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
