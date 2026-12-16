import { Fragment } from "react";
import { FileText } from "lucide-react";
import {
  downloadSowExport,
  type SowScheduleItem,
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

export function FullScheduleView({
  jobId,
  split,
  edits,
  sheetName,
  onSheetChange,
}: {
  jobId: string;
  split: SowSplit;
  edits: AllocationEdits;
  sheetName: string;
  onSheetChange: (name: string) => void;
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
        <div className="sow-sheets" role="group" aria-label="Sheets">
          <span>Sheet</span>
          <div>
            {split.sheets.map((s) => (
              <button
                key={s.name}
                type="button"
                title={s.name}
                aria-pressed={s.name === sheet.name}
                onClick={() => {
                  onSheetChange(s.name);
                }}
              >
                <span>{s.name}</span>
                <b>{s.items.length}</b>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="sow-list-heading">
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
      </div>
      <div className="sow-actions sow-toolbar sow-schedule-toolbar">
        <span className="sow-hint">Change any dropdown to reassign</span>
        <ChangeButtons edits={edits} />
        <DownloadButton
          label="Export"
          edits={edits}
          run={() => downloadSowExport(jobId, "schedule")}
        />
      </div>
      <ApplyNotice edits={edits} />
      <div className="sow-scroll">
        <table className="sow-api-table">
          <thead>
            <tr>
              {[
                "Shared",
                "Ref",
                "Description",
                "Qty",
                "Unit",
                "Overarching trade",
                "Trade allocation",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered.map((item, i) => (
              <Fragment key={item.itemKey}>
                {(i === 0 || ordered[i - 1].section !== item.section) && (
                  <tr className="sow-section-row">
                    <th colSpan={7} scope="rowgroup">
                      {item.section || "-"}
                      <small>
                        {sections.get(item.section)?.length ?? 0}{" "}
                        {sections.get(item.section)?.length === 1
                          ? "item"
                          : "items"}
                      </small>
                    </th>
                  </tr>
                )}
                <tr
                  className={item.match ? "match-" + item.match : undefined}
                  title={
                    item.match
                      ? "Match confidence: " +
                        item.match[0].toUpperCase() +
                        item.match.slice(1)
                      : undefined
                  }
                >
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
                  <td data-label="Ref">{show(item.ref)}</td>
                  <td className="sow-description">{show(item.desc)}</td>
                  <td data-label="Quantity">{show(item.qty)}</td>
                  <td data-label="Unit">{show(item.unit)}</td>
                  <td data-label="Overarching trade">
                    <OverarchingSelect
                      row={item}
                      refText={show(item.ref)}
                      trades={split.trades}
                      edits={edits}
                    />
                  </td>
                  <td data-label="Trade allocation">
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
