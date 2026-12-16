import type { CommittedRoi, RoomResult } from "./qtoStorage";
import { roomPolygons } from "./roomPolygons";

// Sizes on screen (px), like the live app's room drawing.
const FONT = 13;
const CHIP = 14;
const CHIP_DX = 22;
const CHIP_DY = -20;
// The × answers within this radius (px), like the live app.
const HIT = 12;

/** One colour per room, spread by the golden angle (live app). */
function roomColor(i: number) {
  const hue = (i * 137.508 + 14) % 360;
  return {
    fill: `hsla(${hue}, 66%, 52%, 0.32)`,
    stroke: `hsla(${hue}, 74%, 36%, 0.9)`,
    text: `hsl(${hue}, 70%, 22%)`,
  };
}

/**
 * Room Finder's layer on one page: the region (dashed blue), each room filled
 * in its own colour with its area, and a red × beside the area to remove it.
 * Drawn in backend units; `k` turns screen px into those units.
 */
export function RoomOverlay({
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
  result: RoomResult | null;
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
  const rooms =
    result?.pageNumber === page ? roomPolygons(result.response) : [];
  if (!box && !rooms.length) return null;
  const px = k > 0 ? 1 / k : 1;
  return (
    <g className="to-rooms" data-emphasis={saved === "picked" || undefined}>
      {box && (
        <rect
          className="to-roi to-roi-room"
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
        />
      )}
      {rooms.map((room, i) => {
        const color = roomColor(i);
        const label =
          Number.isFinite(room.areaM2) && room.areaM2 > 0
            ? `${room.areaM2.toFixed(1)}m²`
            : "—";
        const { x: lx, y: ly } = room.center;
        const tw = label.length * 0.6 * FONT;
        const cx = lx + CHIP_DX * px,
          cy = ly + CHIP_DY * px,
          arm = CHIP * 0.22 * px;
        const hasId = room.id != null && room.id !== "";
        return (
          <g key={`${i}:${room.id ?? ""}`}>
            <polygon
              className="to-room"
              points={room.points.map((p) => `${p.x},${p.y}`).join(" ")}
              fill={color.fill}
              stroke={color.stroke}
            />
            <rect
              className="to-room-label"
              x={lx - (tw / 2 + 4) * px}
              y={ly - 12 * px}
              width={(tw + 8) * px}
              height={16 * px}
            />
            <text
              className="to-room-area"
              x={lx}
              y={ly}
              fontSize={FONT * px}
              textAnchor="middle"
              fill={color.text}
            >
              {label}
            </text>
            {hasId && !saved && (
              <g
                className="to-remove"
                role={removable ? "button" : undefined}
                aria-label={removable ? "Remove room" : undefined}
                tabIndex={removable ? 0 : undefined}
                data-removable={removable}
                onPointerDown={(e) => {
                  if (removable) e.stopPropagation();
                }}
                onClick={(e) => {
                  if (!removable) return;
                  e.stopPropagation();
                  onRemove(room.id!);
                }}
                onKeyDown={(e) => {
                  if (!removable || (e.key !== "Enter" && e.key !== " "))
                    return;
                  e.preventDefault();
                  onRemove(room.id!);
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
