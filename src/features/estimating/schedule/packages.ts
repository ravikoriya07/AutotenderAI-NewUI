import { officeReport, zip } from "../../../shared/office";
import type { ScheduleRow } from "../work";

export function inPackage(row: ScheduleRow, trade: string) {
  return row.trade === trade || !!row.support?.some((s) => s.trade === trade);
}
export function packageTable(rows: ScheduleRow[], trade?: string) {
  return [
    [
      "Ref",
      "Description",
      "Quantity",
      "Unit",
      "Lead trade",
      "Supporting trade / scope",
      "Source",
    ],
    ...rows
      .filter((r) => !trade || inPackage(r, trade))
      .map((r) => [
        r.sourceRef || r.ref,
        r.description,
        r.qty,
        r.unit,
        r.trade,
        (r.support || [])
          .map((s) => [s.trade, s.scope].filter(Boolean).join(" - "))
          .join("\n"),
        r.source || "",
      ]),
  ];
}
export async function downloadPackages(title: string, rows: ScheduleRow[]) {
  const trades = [
    ...new Set(
      rows.flatMap((r) => [r.trade, ...(r.support || []).map((s) => s.trade)]),
    ),
  ];
  const parts: Record<string, Uint8Array<ArrayBuffer>> = {};
  for (const [i, trade] of trades.entries()) {
    const file =
      i +
      1 +
      " - " +
      trade.replace(/[<>:"/\\|?*]/g, "-").slice(0, 100) +
      ".xlsx";
    parts[file] = new Uint8Array(
      await officeReport("xlsx", packageTable(rows, trade)).arrayBuffer(),
    );
  }
  const url = URL.createObjectURL(zip(parts, "application/zip")),
    a = document.createElement("a");
  a.href = url;
  a.download =
    title.replace(/[<>:"/\\|?*]/g, "-").slice(0, 100) +
    " - Trade documents.zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
