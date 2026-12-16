import { Fragment, useState } from "react";
import { Check, Download, FileText, LoaderCircle } from "lucide-react";
import {
  downloadSowExport,
  type SowScheduleItem,
  type SowSplit,
} from "@/services/sowService";
import {
  isNaTrade,
  overarchingChoices,
  type AllocationEdits,
} from "./useAllocationEdits";

const show = (value: string) => value || "-";

function OverarchingSelect({
  item,
  split,
  edits,
}: {
  item: SowScheduleItem;
  split: SowSplit;
  edits: AllocationEdits;
}) {
  const { tradeId, overarching } = edits.rowValues(item);
  const label = "Overarching trade for " + show(item.ref);
  if (isNaTrade(tradeId, split.trades))
    return (
      <select aria-label={label} disabled value="N/A" title="N/A">
        <option value="N/A">N/A</option>
      </select>
    );
  const choices = overarchingChoices(tradeId, split.trades);
  if (!choices.length)
    return (
      <select aria-label={label} disabled value="">
        <option value="">-</option>
      </select>
    );
  return (
    <select
      aria-label={label}
      value={overarching}
      title={overarching}
      onChange={(e) => edits.changeOverarching(item, e.target.value)}
    >
      {!overarching && (
        <option value="" disabled>
          Select
        </option>
      )}
      {choices.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}

function TradeSelect({
  item,
  split,
  edits,
}: {
  item: SowScheduleItem;
  split: SowSplit;
  edits: AllocationEdits;
}) {
  const { tradeId } = edits.rowValues(item);
  const known = split.trades.some((t) => t.id === tradeId);
  return (
    <select
      aria-label={"Trade allocation for " + show(item.ref)}
      className={tradeId === "unallocated" ? "sow-unallocated" : undefined}
      value={tradeId}
      onChange={(e) => edits.changeTrade(item, e.target.value)}
    >
      {!known && (
        <option value={tradeId} hidden>
          {show(item.tradeLabel)}
        </option>
      )}
      {split.trades.map((t) => (
        <option key={t.id} value={t.id}>
          {t.label}
        </option>
      ))}
    </select>
  );
}

export function FullScheduleView({
  jobId,
  split,
  edits,
}: {
  jobId: string;
  split: SowSplit;
  edits: AllocationEdits;
}) {
  const [sheetName, setSheetName] = useState(split.sheets[0]?.name ?? "");
  const [exporting, setExporting] = useState(false);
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
  const canChange = edits.pending > 0 && !edits.applying;

  async function exportSchedule() {
    setExporting(true);
    edits.setNotice(null);
    try {
      await downloadSowExport(jobId, "schedule");
    } catch (err) {
      edits.setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Download failed.",
      });
    } finally {
      setExporting(false);
    }
  }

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

  const changeButtons = (
    <>
      <button disabled={!canChange} onClick={edits.discard}>
        Discard
      </button>
      <button
        className="sow-primary"
        disabled={!canChange}
        onClick={() => void edits.apply()}
      >
        {edits.applying ? (
          <>
            <LoaderCircle
              size={13}
              className="animate-spin"
              aria-hidden="true"
            />{" "}
            Applying…
          </>
        ) : (
          <>
            <Check size={13} /> Apply changes
          </>
        )}
      </button>
    </>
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
                  setSheetName(s.name);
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
        {changeButtons}
        <button disabled={exporting} onClick={() => void exportSchedule()}>
          {exporting ? (
            <>
              <LoaderCircle
                size={13}
                className="animate-spin"
                aria-hidden="true"
              />{" "}
              Downloading…
            </>
          ) : (
            <>
              <Download size={13} /> Export
            </>
          )}
        </button>
      </div>
      {edits.notice && (
        <p
          className={"sow-apply-notice " + edits.notice.kind}
          role={edits.notice.kind === "error" ? "alert" : "status"}
        >
          <span aria-hidden="true">●</span>
          {edits.notice.text}
        </p>
      )}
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
                      item={item}
                      split={split}
                      edits={edits}
                    />
                  </td>
                  <td data-label="Trade allocation">
                    <TradeSelect item={item} split={split} edits={edits} />
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {canChange && (
        <div
          className="sow-change-bar"
          role="group"
          aria-label="Pending changes"
        >
          <strong>
            {edits.pending} change{edits.pending === 1 ? "" : "s"} pending
          </strong>
          <span>Changes will update trade documents when applied</span>
          {changeButtons}
        </div>
      )}
    </div>
  );
}
