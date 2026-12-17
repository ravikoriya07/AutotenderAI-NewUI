// Schedule exports, as in the prototype: CSV and JSON of the current view,
// and a printable page with the title block and the bill.
import {
  amountOf,
  buildBills,
  descOf,
  isEx,
  qtyOf,
  statusOf,
  summaryData,
} from "./engine";
import type { BoqProject, BoqState, View } from "./types";

export function rowsForExport(
  project: BoqProject,
  state: BoqState,
  view: View,
) {
  const rows = [];
  for (const b of buildBills(project, state, view))
    for (const g of b.subs)
      for (const it of g.items) {
        const qq = qtyOf(state, it);
        const a = amountOf(state, it);
        const ex = isEx(state, it);
        rows.push({
          bill: b.no,
          bill_title: b.title,
          heading: g.sub,
          item: ex ? "" : b.refs[it.id],
          ref: `${b.no}/${ex ? "-" : b.refs[it.id]}`,
          id: it.id,
          nrm2_section: `${it.s} ${project.nrm[it.s]}`,
          trade: it.tr,
          description: descOf(state, it),
          quantity: ex ? 0 : qq.q,
          unit: it.u,
          rate: state.rates[it.id] ?? "",
          amount: a == null ? "" : Math.round(a * 100) / 100,
          spec_refs: it.spec.join("; "),
          drawing_refs: it.dwg
            .map((d) => d + " " + project.dwg[d].t)
            .join("; "),
          calc: qq.calc.replace(/\n/g, " | "),
          confidence: it.c,
          status: statusOf(project, state, it),
        });
      }
  return rows;
}

export function scheduleCsv(project: BoqProject, state: BoqState, view: View) {
  const rows = rowsForExport(project, state, view);
  const h = Object.keys(rows[0]) as (keyof (typeof rows)[number])[];
  const q = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const S = summaryData(project, state, view);
  const sumLines = [
    "",
    "SUMMARY",
    ...S.bills.map(
      (b) =>
        q(`Bill No. ${b.bill} - ${b.title}`) +
        "," +
        q(b.total == null ? "" : b.total.toFixed(2)),
    ),
    q("Sub-total of bills") + "," + q(S.subtotal.toFixed(2)),
    q(`Contractor's overheads and profit @ ${S.ohp_percent ?? 0}%`) +
      "," +
      q(S.ohp_amount.toFixed(2)),
    q("TOTAL (excluding VAT)") + "," + q(S.total_excl_vat.toFixed(2)),
  ];
  return [
    h.join(","),
    ...rows.map((r) => h.map((k) => q(r[k])).join(",")),
    ...sumLines,
  ].join("\n");
}

export function scheduleJson(
  project: BoqProject,
  state: BoqState,
  view: View,
  audit: string[],
) {
  return JSON.stringify(
    {
      project: project.meta,
      standard: "NRM2",
      view,
      inputs: state.inputs,
      items: rowsForExport(project, state, view),
      summary: summaryData(project, state, view),
      audit,
    },
    null,
    2,
  );
}

export function download(name: string, text: string, type: string) {
  const b = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}

const printCss = `
*{box-sizing:border-box}
body{margin:0;padding:18px;font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1c2430;background:#fff}
.boq-title{border:1.5px solid #1c2430;padding:14px 16px;margin:6px 0 18px;text-align:center}
.boq-title .t1{font-size:17px;font-weight:700;letter-spacing:.04em}
.boq-title .t2{font-size:13px;margin-top:2px;color:#5d6b7c}
.boq-title dl{display:grid;grid-template-columns:150px 1fr;gap:3px 12px;text-align:left;margin:12px auto 0;max-width:640px;font-size:12.8px}
.boq-title dt{color:#5d6b7c}.boq-title dd{margin:0}
table{border-collapse:collapse;width:100%;table-layout:fixed}
th,td{text-align:left;padding:5px 8px;vertical-align:top}
th{font-size:12px;font-weight:600;border-bottom:1.5px solid #1c2430}
.num{text-align:right;font-variant-numeric:tabular-nums}
td.amt,td.rate,th:nth-child(5),th:nth-child(6){border-left:1px solid #dfe3e8}
tr.spacer td{height:22px;padding:0}
tr.bill td{padding-top:8px;padding-bottom:8px;border-top:1.5px solid #1c2430;border-bottom:1px solid #dfe3e8;background:#f3f5f8}
tr.bill .bno{font-weight:700;font-size:12px;letter-spacing:.05em;color:#5d6b7c}
tr.bill .btitle{font-weight:700;font-size:14.5px;text-transform:uppercase;letter-spacing:.03em}
tr.bill .bsub{font-size:12px;color:#5d6b7c;margin-top:2px}
tr.subh td{padding-top:14px}
tr.subh .sh{font-weight:600;font-style:italic;text-decoration:underline;text-underline-offset:3px}
tr.item td{border-bottom:1px dotted #e3e7ec}
tr.item .iref{font-weight:600}
tr.item.excl td{color:#5d6b7c}
tr.item.excl .desc{text-decoration:line-through}
.meta{display:none}
input{border:none;width:60px;font:inherit;text-align:right;background:none}
tr.btotal td{border-top:1.5px solid #1c2430;font-weight:600;padding-top:7px;padding-bottom:7px}
tr.btotal td.lbl{text-align:right;font-style:italic}
tr.btotal{break-after:page}
tr.bill{break-inside:avoid;break-after:avoid}
tr.sumrow td{border-bottom:1px solid #dfe3e8}
tr.subtot td{border-top:1.5px solid #1c2430;font-weight:600;padding:7px 8px}
tr.ohp td{font-style:italic}
tr.grand td{border-top:2px solid #1c2430;border-bottom:3px double #1c2430;font-weight:700;padding:8px}
`;

/** Prints the title block and the bill on their own, without the app around them. */
export function printSchedule(
  titleBlock: HTMLElement,
  table: HTMLElement,
  title: string,
) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  const tableCopy = table.cloneNode(true) as HTMLElement;
  // Inputs lose their typed values when cloned: print the values as text.
  tableCopy.querySelectorAll("input").forEach((inp, i) => {
    const live = table.querySelectorAll("input")[i];
    const span = doc.createElement("span");
    span.textContent = live ? live.value : inp.value;
    inp.replaceWith(span);
  });
  doc.open();
  doc.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title></title><style>${printCss}</style></head><body></body></html>`,
  );
  doc.close();
  doc.title = title;
  doc.body.append(
    doc.importNode(titleBlock, true),
    doc.importNode(tableCopy, true),
  );
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 100);
}
