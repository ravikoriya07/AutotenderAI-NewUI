import { Fragment } from "react";
import { FileSpreadsheet, FileText, Info, TriangleAlert } from "lucide-react";
import {
  downloadSowExport,
  type SowScheduleItem,
  type SowSplit,
  type SowTrade,
  type SowTradeItem,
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

/** Prefix the old screen put before unallocated and general documents. */
function prefix(doc: SowTrade) {
  return doc.id === "unallocated" ? "⚠ " : doc.id === "general" ? "◕ " : "";
}

export function TradeDocumentsView({
  jobId,
  split,
  edits,
  activeId,
  onSelect,
}: {
  jobId: string;
  split: SowSplit;
  edits: AllocationEdits;
  activeId: string;
  onSelect: (id: string) => void;
}) {
  const docs = split.pricingDocuments;
  const doc = docs.find((d) => d.id === activeId);
  const unallocated = doc?.id === "unallocated";

  // Saved trade and overarching trade come from the Full Schedule row with the same item_key.
  const scheduleRows = new Map<string, SowScheduleItem>();
  for (const sheet of split.sheets)
    for (const row of sheet.items)
      if (row.itemKey) scheduleRows.set(row.itemKey, row);
  const sharedRefs = new Set(split.sharedItems.map((i) => i.ref));

  // Group by section in order of first appearance, as before.
  const sections = new Map<string, SowTradeItem[]>();
  for (const item of doc?.items ?? []) {
    const name = item.section || doc!.label;
    const list = sections.get(name);
    if (list) list.push(item);
    else sections.set(name, [item]);
  }
  // Rows are numbered 1..n down the whole document, across sections.
  const rowNumbers = new Map<SowTradeItem, number>();
  for (const items of sections.values())
    for (const item of items) rowNumbers.set(item, rowNumbers.size + 1);
  const fileName = doc
    ? doc.label.replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "-") +
      "_Pricing.xlsx"
    : "";
  const itemCount = doc?.items.length ?? 0;

  return (
    <div className="sow-content sow-package-view sow-trade-docs">
      <nav className="sow-catalog" aria-label="Pricing documents">
        <h4>Pricing documents</h4>
        {docs.map((d) => (
          <button
            key={d.id}
            aria-pressed={d.id === activeId}
            className={d.id === "unallocated" ? "sow-unallocated" : undefined}
            onClick={() => onSelect(d.id)}
          >
            <span>
              {prefix(d)}
              {d.label}
              {d.nbs.length > 0 && (
                <span className="sow-nbs">
                  {d.nbs.map((code) => (
                    <i key={code}>{code}</i>
                  ))}
                </span>
              )}
            </span>
            <b>{d.lineCount} items</b>
          </button>
        ))}
      </nav>
      {!doc ? (
        <div className="sow-empty-state">
          <FileText size={22} />
          <strong>Select a document to preview</strong>
        </div>
      ) : (
        <div className="sow-doc-pane">
          <div className="sow-doc-bar">
            <h3 className={unallocated ? "sow-unallocated" : undefined}>
              {prefix(doc)}
              {doc.label}
              <small className="sow-list-count">
                {doc.nbs.length > 0 && doc.nbs.join(" · ") + " · "}
                {doc.lineCount} items
              </small>
            </h3>
            <div className="sow-actions">
              <select
                aria-label="Trade document"
                value={doc.id}
                onChange={(e) => onSelect(e.target.value)}
              >
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {prefix(d) + d.label}
                  </option>
                ))}
              </select>
              <ChangeButtons edits={edits} />
              {!unallocated && (
                <DownloadButton
                  key={doc.id}
                  className="sow-primary"
                  label="Download Excel"
                  edits={edits}
                  run={() =>
                    downloadSowExport(jobId, "trade", doc.excelTradeId)
                  }
                />
              )}
            </div>
          </div>
          {unallocated && (
            <p className="sow-unallocated sow-doc-hint">
              These items could not be automatically assigned to a trade —
              choose a trade for each one, then press Apply Changes.
            </p>
          )}
          <ApplyNotice edits={edits} />
          <div className="sow-trade-sheet sow-trade-alloc">
            {!unallocated && (
              <div className="sow-sheet-band">
                <FileSpreadsheet size={15} />
                <strong>{fileName}</strong>
                <span>Excel preview</span>
              </div>
            )}
            {/* Another document opens at the top, as before. */}
            <div className="sow-scroll" key={doc.id}>
              <table>
                <thead>
                  <tr>
                    {[
                      "",
                      "Item",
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
                  {[...sections].map(([name, items]) => (
                    <Fragment key={name}>
                      <tr className="sow-section-row">
                        <th colSpan={7} scope="rowgroup">
                          {name}
                        </th>
                      </tr>
                      {items.map((item, i) => {
                        const saved = scheduleRows.get(item.itemKey);
                        const row = {
                          itemKey: item.itemKey,
                          tradeId: saved?.tradeId || item.tradeId,
                          overarchingTrade:
                            saved?.overarchingTrade || item.overarchingTrade,
                          sharedItemId: saved?.sharedItemId ?? null,
                        };
                        return (
                          <tr key={(item.itemKey || item.ref) + ":" + i}>
                            <td className="sow-row-num">
                              {rowNumbers.get(item)}
                            </td>
                            <td data-label="Item">{item.ref}</td>
                            <td className="sow-item-text">
                              {item.sourceSheet && (
                                <span className="sow-tag">
                                  Sheet: {item.sourceSheet}
                                </span>
                              )}
                              {sharedRefs.has(item.ref) && (
                                <span className="sow-tag shared">SHARED</span>
                              )}
                              {item.desc}
                              {item.note && (
                                <small className="sow-note">{item.note}</small>
                              )}
                            </td>
                            <td data-label="Qty">{item.qty}</td>
                            <td data-label="Unit">{item.unit}</td>
                            {item.itemKey ? (
                              <>
                                <td data-label="Overarching Trade">
                                  <OverarchingSelect
                                    row={row}
                                    refText={show(item.ref)}
                                    trades={split.trades}
                                    edits={edits}
                                  />
                                </td>
                                <td data-label="Trade Allocation">
                                  <TradeSelect
                                    row={row}
                                    refText={show(item.ref)}
                                    tradeLabel={saved?.tradeLabel}
                                    trades={split.trades}
                                    edits={edits}
                                  />
                                </td>
                              </>
                            ) : (
                              <>
                                <td data-label="Overarching Trade">-</td>
                                <td data-label="Trade Allocation">-</td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            {!unallocated && itemCount < doc.lineCount && (
              <p className="sow-more-lines">
                ... {doc.lineCount - itemCount} further line items in full Excel
                file
              </p>
            )}
          </div>
          {unallocated ? (
            <p className="sow-doc-info warn">
              <TriangleAlert size={14} aria-hidden="true" />
              <span>
                {itemCount} item{itemCount === 1 ? "" : "s"} need manual
                allocation. Choose a trade for each item, then press{" "}
                <strong>Apply Changes</strong>.
              </span>
            </p>
          ) : (
            <p className="sow-doc-info">
              <Info size={14} aria-hidden="true" />
              <span>
                Full Excel contains all{" "}
                <strong>{doc.lineCount} line items</strong> grouped by section
                heading. Change any dropdown to reassign, then press{" "}
                <strong>Apply Changes</strong>.
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
