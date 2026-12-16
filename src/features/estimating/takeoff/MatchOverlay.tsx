import type { AutoCountMatch } from "@/services/autoCountService";
import type { CommittedRoi, MatchResult } from "./qtoStorage";

const size = (m: AutoCountMatch) => ({
  w: Number(m.w ?? m.width ?? 0),
  h: Number(m.h ?? m.height ?? 0),
});

/**
 * Auto Count's (or Doors') layer on one page, like the live app: the region box,
 * every match, and a red × on each match to remove it.
 * Drawn in backend units; `k` turns screen px into those units.
 */
export function MatchOverlay({
  page,
  k,
  roi,
  result,
  removable,
  onRemove,
  saved,
  variant = "autoCount",
}: {
  page: number;
  k: number;
  roi: CommittedRoi | null;
  result: MatchResult | null;
  /** The × answers clicks (Select and Auto Count tools, not while busy). */
  removable: boolean;
  onRemove: (id: string | number) => void;
  /**
   * A saved item drawn with the live layers: "plain" without its region or
   * ×, "picked" (tapped in Saved items) with its region, highlighted.
   */
  saved?: "plain" | "picked";
  /** Doors are teal with a green region, like the live app. */
  variant?: "autoCount" | "doorFinder";
}) {
  // A new box shows in place of the last run's box on its page.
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
  const matches = result?.pageNumber === page ? result.matches : [];
  if (!box && !matches.length) return null;
  const px = k > 0 ? 1 / k : 1;
  return (
    <g
      className="to-matches"
      data-variant={variant}
      data-emphasis={saved === "picked" || undefined}
    >
      {box && (
        <rect
          className="to-roi"
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
        />
      )}
      {matches.map((m, i) => {
        const { w, h } = size(m);
        const x = Number(m.x),
          y = Number(m.y);
        if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0)
          return null;
        const hasId = m.id != null && m.id !== "";
        // The × keeps the live app's size on screen: 14–20 px, inside the box corner.
        const mw = w * k,
          mh = h * k;
        const side = Math.max(
          14,
          Math.min(20, Math.min(mw, mh) * 0.35, mw * 0.45),
        );
        const pad = Math.min(3, mw * 0.04);
        const cx = x + w - (pad + side / 2) * px,
          cy = y + (pad + side / 2) * px,
          arm = side * 0.22 * px;
        return (
          <g key={`${i}:${m.id ?? ""}`}>
            <rect className="to-match" x={x} y={y} width={w} height={h} />
            {hasId && !saved && (
              <g
                className="to-remove"
                role={removable ? "button" : undefined}
                aria-label={
                  removable
                    ? variant === "doorFinder"
                      ? "Remove door"
                      : "Remove match"
                    : undefined
                }
                tabIndex={removable ? 0 : undefined}
                data-removable={removable}
                onPointerDown={(e) => {
                  if (removable) e.stopPropagation();
                }}
                onClick={(e) => {
                  if (!removable) return;
                  e.stopPropagation();
                  onRemove(m.id!);
                }}
                onKeyDown={(e) => {
                  if (!removable || (e.key !== "Enter" && e.key !== " "))
                    return;
                  e.preventDefault();
                  onRemove(m.id!);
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
