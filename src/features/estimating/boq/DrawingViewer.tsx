import { useEffect, useRef } from "react";
import type { BoqProject } from "./types";
import type { Highlight } from "./useBoqSession";

/**
 * A drawing sheet with a clickable box over every region the reading found,
 * as in the prototype. Zoom sets the sheet width (1 = fit the viewport).
 */
export function DrawingViewer({
  project,
  sheet,
  onSheet,
  zoom,
  highlight,
  showAll = false,
  onElement,
  follow = false,
  maxHeight,
  label,
}: {
  project: BoqProject;
  sheet: string | null;
  onSheet: (id: string) => void;
  zoom: number;
  highlight: Highlight;
  /** Light every region (Show all detected regions). */
  showAll?: boolean;
  onElement: (k: string) => void;
  /** Scroll to the first lit region when the highlight changes. */
  follow?: boolean;
  maxHeight?: number;
  label: string;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const sh =
    project.sheets.find((s) => s.id === sheet) || project.sheets[0] || null;

  useEffect(() => {
    if (!follow || !highlight.els.length) return;
    const vp = viewport.current;
    const o = vp?.querySelector<HTMLElement>(
      `[data-el="${CSS.escape(highlight.els[0])}"]`,
    );
    if (vp && o)
      vp.scrollTo({
        top: Math.max(0, o.offsetTop - 80),
        left: Math.max(0, o.offsetLeft - 120),
        behavior: "smooth",
      });
  }, [follow, highlight, sh?.id]);

  if (!sh)
    return (
      <div className="boq-viewport" style={{ maxHeight }}>
        <div className="boq-muted boq-small boq-no-drawing">
          No drawing loaded.
        </div>
      </div>
    );
  const lit = new Set(highlight.els);
  return (
    <div className="boq-viewport" ref={viewport} style={{ maxHeight }}>
      <div className="boq-drawing" style={{ width: zoom * 100 + "%" }}>
        {project.sheets.length > 1 && (
          <div className="boq-sheettabs" role="group" aria-label="Sheets">
            {project.sheets.map((s) => (
              <button
                key={s.id}
                type="button"
                className="boq-btn small"
                aria-pressed={s.id === sh.id}
                onClick={() => onSheet(s.id)}
              >
                {s.label || s.id}
              </button>
            ))}
          </div>
        )}
        <div className="boq-sheet">
          <img src={sh.src} alt={sh.label || label} draggable={false} />
          {Object.entries(project.elements).map(([k, e]) => {
            if (!e.box || (e.sheet || "S1") !== sh.id) return null;
            const [x1, y1, x2, y2] = e.box;
            const on = showAll || lit.has(k);
            return (
              <button
                key={k}
                type="button"
                data-el={k}
                className={
                  "boq-ov" +
                  (on
                    ? highlight.conflict && lit.has(k)
                      ? " is-conflict"
                      : " is-lit"
                    : "")
                }
                style={{
                  left: (x1 / sh.w) * 100 + "%",
                  top: (y1 / sh.h) * 100 + "%",
                  width: (Math.max(4, x2 - x1) / sh.w) * 100 + "%",
                  height: (Math.max(4, y2 - y1) / sh.h) * 100 + "%",
                }}
                title={e.label}
                aria-label={e.label}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onElement(k);
                }}
              >
                <span className="boq-ov-tag">{e.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
