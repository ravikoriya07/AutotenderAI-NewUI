import { Fragment, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import {
  downloadSowExport,
  type SowScheduleItem,
  type SowSheet,
  type SowSplit,
} from "@/services/sowService";
import {
  ApplyNotice,
  ChangeButtons,
  DownloadButton,
  OverarchingSelect,
  TradeSelect,
} from "./AllocationControls";
import type { AllocationEdits } from "./useAllocationEdits";

const show = (value: string) => value || "-";

/**
 * The sheet tabs. As before: arrows show only when the tabs overflow, the
 * mouse wheel scrolls sideways, and the scroll position is kept between visits.
 */
function SheetTabs({
  sheets,
  active,
  onSelect,
  scroll,
}: {
  sheets: SowSheet[];
  active: string;
  onSelect: (name: string) => void;
  scroll: { current: number };
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [nav, setNav] = useState({ overflow: false, start: true, end: true });
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    el.scrollLeft = scroll.current;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setNav({
        overflow: max > 4,
        start: el.scrollLeft <= 2,
        end: el.scrollLeft >= max - 2,
      });
    };
    const onScroll = () => {
      scroll.current = el.scrollLeft;
      update();
    };
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 4) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("scroll", onScroll);
    el.addEventListener("wheel", onWheel, { passive: false });
    const resize = new ResizeObserver(update);
    resize.observe(el);
    update();
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      resize.disconnect();
    };
  }, [scroll, sheets]);
  const move = (direction: number) => {
    const el = strip.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(160, Math.round(el.clientWidth * 0.72)),
      behavior: "smooth",
    });
  };
  return (
    <div className="sow-sheets" role="group" aria-label="Sheets">
      <span>Sheet</span>
      <button
        type="button"
        className="sow-sheet-nav"
        aria-label="Previous sheets"
        hidden={!nav.overflow}
        disabled={nav.start}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => move(-1)}
      >
        <ChevronLeft size={14} />
      </button>
      <div ref={strip}>
        {sheets.map((s) => (
          <button
            key={s.name}
            type="button"
            title={s.name}
            aria-pressed={s.name === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelect(s.name)}
          >
            <span>{s.name}</span>
            <b>{s.items.length}</b>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="sow-sheet-nav"
        aria-label="Next sheets"
        hidden={!nav.overflow}
        disabled={nav.end}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => move(1)}
      >
        <ChevronRight size={14} />
      </button>
    </div>
  );
}

export function FullScheduleView({
  jobId,
  split,
  edits,
  sheetName,
  onSheetChange,
  sheetScroll,
}: {
  jobId: string;
  split: SowSplit;
  edits: AllocationEdits;
  sheetName: string;
  onSheetChange: (name: string) => void;
  /** Sheet strip scroll position, kept while other tabs are open. */
  sheetScroll: { current: number };
}) {
  const sheet =
    split.sheets.find((s) => s.name === sheetName) ?? split.sheets[0];

  // Sort by reference, then group by section in order of first appearance, as before.
  const sorted = [...(sheet?.items ?? [])].sort((a, b) =>
    a.ref.localeCompare(b.ref, undefined, { numeric: true }),
  );
  const sections = new Map<string, SowScheduleItem[]>();
  for (const item of sorted) {
    const list = sections.get(item.section);
    if (list) list.push(item);
    else sections.set(item.section, [item]);
  }
  const ordered = [...sections.values()].flat();
  const unallocated = ordered.filter((i) => i.tradeId === "unallocated").length;
  const hasMatch = ordered.some((i) => i.match);

  if (!sheet || !sorted.length)
    return (
      <div className="sow-content">
        <div className="sow-empty-state">
          <FileText size={22} />
          <strong>No schedule items available yet</strong>
          <small>Run AI Trade Split to populate the full schedule.</small>
        </div>
      </div>
    );

  return (
    <div className="sow-content sow-full-schedule">
      {split.sheets.length > 0 && (
        <SheetTabs
          sheets={split.sheets}
          active={sheet.name}
          onSelect={onSheetChange}
          scroll={sheetScroll}
        />
      )}
      <div className="sow-fs-bar">
        <h3>
          Full Schedule
          <small className="sow-list-count">
            {ordered.length} items · {sections.size} sections
            {unallocated > 0 && (
              <em className="sow-unallocated"> · {unallocated} unallocated</em>
            )}
          </small>
        </h3>
        {hasMatch && (
          <span
            className="sow-match-legend"
            title="Row colour shows how confident the trade match is"
          >
            Match
            <i className="high">High</i>
            <i className="medium">Medium</i>
            <i className="low">Low</i>
          </span>
        )}
        <span className="sow-hint">Change any dropdown to reassign</span>
        <div className="sow-actions">
          <ChangeButtons edits={edits} />
          <DownloadButton
            label="Export"
            edits={edits}
            run={() => downloadSowExport(jobId, "schedule")}
          />
        </div>
      </div>
      <ApplyNotice edits={edits} />
      {/* A new sheet opens at the top, as before. */}
      <div className="sow-scroll" key={sheet.name}>
        <table className="sow-api-table">
          <thead>
            <tr>
              {[
                "",
                "Ref",
                "Shared",
                "Description",
                "Qty",
                "Unit",
                "Overarching Trade",
                "Trade Allocation",
              ].map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered.map((item, i) => (
              <Fragment key={item.itemKey}>
                {(i === 0 || ordered[i - 1].section !== item.section) && (
                  <tr className="sow-section-row">
                    <th colSpan={8} scope="rowgroup">
                      {item.section}
                      <small>
                        {sections.get(item.section)?.length ?? 0}{" "}
                        {sections.get(item.section)?.length === 1
                          ? "item"
                          : "items"}
                      </small>
                    </th>
                  </tr>
                )}
                <tr className={item.match ? "match-" + item.match : undefined}>
                  <td
                    className="sow-row-num"
                    title={
                      item.match
                        ? "Match confidence: " +
                          item.match[0].toUpperCase() +
                          item.match.slice(1)
                        : undefined
                    }
                  >
                    {i + 1}
                  </td>
                  <td data-label="Ref">{show(item.ref)}</td>
                  <td data-label="Shared">
                    <input
                      type="checkbox"
                      title="Shared item"
                      checked={edits.rowValues(item).shared}
                      onChange={(e) =>
                        edits.changeShared(item, e.target.checked)
                      }
                      aria-label={"Mark " + show(item.ref) + " as shared"}
                    />
                  </td>
                  <td className="sow-description">{show(item.desc)}</td>
                  <td data-label="Quantity">{show(item.qty)}</td>
                  <td data-label="Unit">{show(item.unit)}</td>
                  <td data-label="Overarching Trade">
                    <OverarchingSelect
                      row={item}
                      refText={show(item.ref)}
                      trades={split.trades}
                      edits={edits}
                    />
                  </td>
                  <td data-label="Trade Allocation">
                    <TradeSelect
                      row={item}
                      refText={show(item.ref)}
                      tradeLabel={item.tradeLabel}
                      trades={split.trades}
                      edits={edits}
                    />
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {edits.pending > 0 && !edits.applying && (
        <div
          className="sow-change-bar"
          role="group"
          aria-label="Pending changes"
        >
          <strong>
            {edits.pending} change{edits.pending === 1 ? "" : "s"} pending
          </strong>
          <span>Changes will update trade documents when applied</span>
          <ChangeButtons edits={edits} />
        </div>
      )}
    </div>
  );
}
