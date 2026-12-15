import { Fragment } from "react";
import { FileSpreadsheet } from "lucide-react";
import type { ScheduleRow } from "../work";

const currency = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export function TradePreview({
  trade,
  items,
  filtered,
  rates,
  edit,
}: {
  trade: string;
  items: ScheduleRow[];
  filtered: ScheduleRow[];
  rates: Record<string, number>;
  edit: (ref: string) => void;
}) {
  function amount(row: ScheduleRow) {
    const quantity = Number(row.qty.replace(/,/g, ""));
    return row.trade === trade &&
      Number.isFinite(rates[row.ref]) &&
      row.qty.trim() &&
      Number.isFinite(quantity)
      ? quantity * rates[row.ref]
      : undefined;
  }
  const priced = filtered
    .map(amount)
    .filter((value): value is number => typeof value === "number");
  return (
    <div className="sow-trade-sheet">
      <div className="sow-sheet-band">
        <FileSpreadsheet size={15} />
        <strong>{trade} · Pricing schedule</strong>
        <span>Worksheet preview</span>
      </div>
      <div className="sow-scroll">
        <table>
          <thead>
            <tr>
              {[
                "Item",
                "Description",
                "Qty",
                "Unit",
                "Rate (£)",
                "Total (£)",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((r, i) => (
              <Fragment key={r.ref}>
                {r.section && (!i || items[i - 1].section !== r.section) && (
                  <tr className="sow-section-row">
                    <th colSpan={6} scope="rowgroup">
                      {r.section}
                    </th>
                  </tr>
                )}
                <tr>
                  <td data-label="Item">{r.sourceRef || r.ref}</td>
                  <td className="sow-item-text">
                    {r.description}
                    <button className="sow-edit" onClick={() => edit(r.ref)}>
                      Edit
                    </button>
                    {r.trade !== trade && (
                      <small>
                        {r.support?.find((s) => s.trade === trade)?.scope ||
                          "Supporting trade"}{" "}
                        · Lead: {r.trade}
                      </small>
                    )}
                  </td>
                  <td data-label="Qty">{r.qty}</td>
                  <td data-label="Unit">{r.unit}</td>
                  <td data-label="Rate">
                    {r.trade === trade && Number.isFinite(rates[r.ref])
                      ? currency.format(rates[r.ref])
                      : "—"}
                  </td>
                  <td data-label="Total">
                    {amount(r) !== undefined
                      ? currency.format(amount(r)!)
                      : "—"}
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sow-sheet-total">
        <strong>
          {priced.length === filtered.length
            ? "Total (excl. VAT)"
            : "Priced subtotal (excl. VAT)"}
        </strong>
        <span>
          {priced.length
            ? currency.format(priced.reduce((sum, n) => sum + n, 0))
            : "—"}
        </span>
      </div>
    </div>
  );
}
