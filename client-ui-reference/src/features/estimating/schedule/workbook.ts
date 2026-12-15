import { escapeXml as esc, zip } from "../../../shared/office";
import { loadWorkbookTemplate } from "./template";
import type { ScheduleRow } from "../work";

export const bookOptions = [
  "Tender summary",
  "Client pricing document",
  "Comparison tabs",
  "Provisional sums",
  "Subcontractor summary",
  "Rate cross-links",
] as const;
type Cell = string | number | { formula: string };
type Tab = { name: string; rows: Cell[][] };
export async function exportWorkbook(
  title: string,
  rows: ScheduleRow[],
  options: readonly string[],
  rates: Record<string, number>,
  client: string,
  templateFile?: File,
) {
  const template = templateFile
    ? await loadWorkbookTemplate(templateFile)
    : null;
  const tabs: Tab[] = [],
    used = new Set<string>(template?.names.map((name) => name.toLowerCase()));
  function add(title: string, rows: Cell[][]) {
    const base =
      title
        .replace(/[:\\/?*\[\]']/g, " ")
        .trim()
        .slice(0, 31) || "Schedule";
    let name = base,
      n = 1;
    while (used.has(name.toLowerCase())) {
      const suffix = " " + ++n;
      name = base.slice(0, 31 - suffix.length) + suffix;
    }
    used.add(name.toLowerCase());
    tabs.push({ name, rows });
    return name;
  }
  const selected = (label: string) => options.includes(label);
  const trades = [...new Set(rows.map((r) => r.trade))],
    links = new Map<string, string>();
  const header = [
    "Reference",
    "Description",
    "Quantity",
    "Unit",
    "Trade",
    "Rate",
    "Amount",
  ];
  const grid = (items: ScheduleRow[], cross: boolean): Cell[][] => [
    header,
    ...items.map((r, i) => {
      const ref = links.get(r.ref),
        raw = r.qty.replace(/,/g, ""),
        qty = raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : r.qty;
      return [
        r.sourceRef || r.ref,
        r.description,
        qty,
        r.unit,
        r.trade,
        cross && ref
          ? { formula: "IF(ISNUMBER(" + ref + ")," + ref + ',"")' }
          : (rates[r.ref] ?? ""),
        {
          formula:
            "IF(AND(ISNUMBER(C" +
            (i + 2) +
            "),ISNUMBER(F" +
            (i + 2) +
            ")),C" +
            (i + 2) +
            "*F" +
            (i + 2) +
            ',"")',
        },
      ];
    }),
  ];
  if (selected("Tender summary"))
    add("Tender Summary", [
      [title],
      ["Client", client],
      ["Trade", "Items"],
      ...trades.map((t) => [t, rows.filter((r) => r.trade === t).length]),
    ]);
  const full = selected("Client pricing document") ? add("4. SoW", []) : "";
  if (selected("Comparison tabs"))
    for (const t of trades) {
      const items = rows.filter((r) => r.trade === t);
      const vendors = [
        "Bidder 1",
        "Bidder 2",
        "Bidder 3",
        "Bidder 4",
        "Bidder 5",
      ];
      const comparison: Cell[][] = [
        ["Trade", t],
        ["Selected bidder (1-5)", 1],
        [...header, ...vendors],
      ];
      const name = add("Comp " + t, comparison);
      for (const [i, r] of items.entries()) {
        const n = i + 4,
          raw = r.qty.replace(/,/g, ""),
          qty =
            raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : r.qty;
        const choice = "INDEX(H" + n + ":L" + n + ",1,$B$2)";
        comparison.push([
          r.sourceRef || r.ref,
          r.description,
          qty,
          r.unit,
          r.trade,
          {
            formula: "IFERROR(IF(COUNT(" + choice + ")," + choice + ',""),"")',
          },
          {
            formula:
              "IF(AND(ISNUMBER(C" +
              n +
              "),ISNUMBER(F" +
              n +
              ")),C" +
              n +
              "*F" +
              n +
              ',"")',
          },
          rates[r.ref] ?? "",
          "",
          "",
          "",
          "",
        ]);
        links.set(r.ref, "'" + name + "'!F" + n);
      }
    }
  if (full)
    tabs.find((t) => t.name === full)!.rows = grid(
      rows,
      selected("Rate cross-links"),
    );
  if (selected("Provisional sums"))
    add(
      "Provisional Sums",
      grid(
        rows.filter((r) =>
          /provisional sum/i.test(r.description + " " + r.trade),
        ),
        false,
      ),
    );
  if (selected("Subcontractor summary"))
    add("SC Summary", [
      ["Trade", "Items", "Priced items"],
      ...trades.map((t) => [
        t,
        rows.filter((r) => r.trade === t).length,
        rows.filter((r) => r.trade === t && r.ref in rates).length,
      ]),
    ]);
  if (!tabs.length) throw Error("Select at least one workbook sheet.");
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    pkg = "http://schemas.openxmlformats.org/package/2006/relationships",
    mime = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const parts: Record<string, string> = {
    "_rels/.rels":
      '<Relationships xmlns="' +
      pkg +
      '"><Relationship Id="rId1" Type="' +
      rel +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      mime +
      '.sheet.main+xml"/>' +
      tabs
        .map(
          (_, i) =>
            '<Override PartName="/xl/worksheets/sheet' +
            (i + 1) +
            '.xml" ContentType="' +
            mime +
            '.worksheet+xml"/>',
        )
        .join("") +
      "</Types>",
    "xl/workbook.xml":
      '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      tabs
        .map(
          (t, i) =>
            '<sheet name="' +
            esc(t.name) +
            '" sheetId="' +
            (i + 1) +
            '" r:id="rId' +
            (i + 1) +
            '"/>',
        )
        .join("") +
      '</sheets><calcPr fullCalcOnLoad="1"/></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships xmlns="' +
      pkg +
      '">' +
      tabs
        .map(
          (_, i) =>
            '<Relationship Id="rId' +
            (i + 1) +
            '" Type="' +
            rel +
            '/worksheet" Target="worksheets/sheet' +
            (i + 1) +
            '.xml"/>',
        )
        .join("") +
      "</Relationships>",
  };
  tabs.forEach((t, i) => {
    parts["xl/worksheets/sheet" + (i + 1) + ".xml"] =
      '<worksheet xmlns="' +
      ns +
      '"><cols><col min="1" max="1" width="19" customWidth="1"/><col min="2" max="2" width="68" customWidth="1"/><col min="3" max="7" width="18" customWidth="1"/></cols><sheetData>' +
      t.rows
        .map(
          (r, n) =>
            '<row r="' +
            (n + 1) +
            '">' +
            r
              .map((v, j) => {
                const key = String.fromCharCode(65 + j) + (n + 1);
                if (typeof v === "object")
                  return '<c r="' + key + '"><f>' + esc(v.formula) + "</f></c>";
                return typeof v === "number"
                  ? '<c r="' + key + '"><v>' + v + "</v></c>"
                  : '<c r="' +
                      key +
                      '" t="inlineStr"><is><t xml:space="preserve">' +
                      esc(v) +
                      "</t></is></c>";
              })
              .join("") +
            "</row>",
        )
        .join("") +
      "</sheetData></worksheet>";
  });
  if (template)
    tabs.forEach((sheet, i) =>
      template.append(
        sheet.name,
        parts["xl/worksheets/sheet" + (i + 1) + ".xml"],
      ),
    );
  const link = document.createElement("a"),
    url = URL.createObjectURL(
      zip(template?.finish() || parts, mime + ".sheet"),
    );
  link.href = url;
  link.download =
    title.replace(/[<>:"/\\|?*]/g, "-").slice(0, 130) +
    " - Tender workbook.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
