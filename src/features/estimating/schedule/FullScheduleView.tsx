import { Fragment, useState } from "react";
import { FileText, Search } from "lucide-react";
import type {
  SowScheduleItem,
  SowSplit,
  SowTrade,
} from "@/services/sowService";

const pageSize = 40;
const naIds = /^(N\/A|NA|NOT[_ ]APPLICABLE)$/i;

/** True for the "N/A" trade, which has no overarching trade. Same rule as the old screen. */
export function isNaTrade(tradeId: string, trades: SowTrade[]): boolean {
  const id = tradeId.trim();
  if (!id) return false;
  if (naIds.test(id) || /^(NA|N\/A)[-_]/i.test(id)) return true;
  const trade = trades.find((t) => t.id.trim() === id);
  if (!trade) return false;
  const label = trade.label.trim().toUpperCase();
  return (
    naIds.test(trade.id.trim()) ||
    label === "N/A" ||
    label === "NA" ||
    /^N\/A(\s*[-—–]|$)/.test(label) ||
    label.startsWith("NOT APPLICABLE")
  );
}

function overarchingText(item: SowScheduleItem, trades: SowTrade[]): string {
  if (isNaTrade(item.tradeId, trades)) return "N/A";
  const choices = trades.find((t) => t.id === item.tradeId)?.overarchingTrades;
  return choices?.includes(item.overarchingTrade) ? item.overarchingTrade : "-";
}

const show = (value: string) => value || "-";

export function FullScheduleView({ split }: { split: SowSplit }) {
  const [sheetName, setSheetName] = useState(split.sheets[0]?.name ?? "");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const sheet =
    split.sheets.find((s) => s.name === sheetName) ?? split.sheets[0];
  const tradeLabel = new Map(split.trades.map((t) => [t.id, t.label]));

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

  const term = query.trim().toLowerCase();
  const visible = term
    ? ordered.filter((i) =>
        [i.ref, i.desc, tradeLabel.get(i.tradeId) ?? "", i.overarchingTrade]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : ordered;
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, pages - 1);
  const pageRows = visible.slice(current * pageSize, (current + 1) * pageSize);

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
    <div className="sow-content">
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
                  setQuery("");
                  setPage(0);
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
      <div className="sow-actions sow-toolbar">
        <span className="sow-search">
          <Search size={15} />
          <input
            aria-label="Search schedule"
            placeholder="Search by reference, work or trade"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </span>
      </div>
      {pageRows.length > 0 ? (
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
              {pageRows.map((item, i) => (
                <Fragment key={item.itemKey}>
                  {(i === 0 || pageRows[i - 1].section !== item.section) && (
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
                        disabled
                        checked={Boolean(item.sharedItemId)}
                        aria-label={"Shared item " + item.ref}
                      />
                    </td>
                    <td data-label="Ref">{show(item.ref)}</td>
                    <td className="sow-description">{show(item.desc)}</td>
                    <td data-label="Quantity">{show(item.qty)}</td>
                    <td data-label="Unit">{show(item.unit)}</td>
                    <td data-label="Overarching trade">
                      {overarchingText(item, split.trades)}
                    </td>
                    <td
                      data-label="Trade allocation"
                      className={
                        item.tradeId === "unallocated"
                          ? "sow-unallocated"
                          : undefined
                      }
                    >
                      {tradeLabel.get(item.tradeId) ??
                        show(item.tradeLabel || item.tradeId)}
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="sow-empty-state">
          <FileText size={22} />
          <strong>No matching items</strong>
          <small>Try a different search.</small>
        </div>
      )}
      <div className="sow-actions sow-paging">
        <small>
          {visible.length} items · Page {current + 1} of {pages}
        </small>
        <button disabled={!current} onClick={() => setPage(current - 1)}>
          Previous
        </button>
        <button
          disabled={current + 1 >= pages}
          onClick={() => setPage(current + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
