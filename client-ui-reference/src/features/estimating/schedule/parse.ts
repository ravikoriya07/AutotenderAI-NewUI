import { officeText, zipParts } from "../../../shared/officeText";
import { pdfText } from "../../../shared/pdfText";
import type { ScheduleRow } from "../work";

export type Method =
  "NBS codes and headings" | "NBS codes only" | "Section headings only";
export const methods: Method[] = [
  "NBS codes and headings",
  "NBS codes only",
  "Section headings only",
];
type Sheet = { name: string; rows: string[][] };
const tags = (e: Document | Element, tag: string) =>
  Array.from(e.getElementsByTagNameNS("*", tag));
const xml = (s: string) =>
  new DOMParser().parseFromString(s, "application/xml");
const colIndex = (a: string) =>
  [...a].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
async function excelSheets(file: File): Promise<Sheet[]> {
  const parts = await zipParts(file, (k) =>
    /^xl\/(?:sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/sheet\d+\.xml)$/.test(
      k,
    ),
  );
  const strings = tags(
    xml(parts.get("xl/sharedStrings.xml") || "<x/>"),
    "si",
  ).map((c) =>
    tags(c, "t")
      .map((x) => x.textContent)
      .join(""),
  );
  const targets = new Map(
    tags(
      xml(parts.get("xl/_rels/workbook.xml.rels") || "<x/>"),
      "Relationship",
    ).map((e) => [e.getAttribute("Id"), e.getAttribute("Target") || ""]),
  );
  return tags(xml(parts.get("xl/workbook.xml") || "<x/>"), "sheet").map(
    (sheet) => {
      const target = targets.get(sheet.getAttribute("r:id")) || "",
        path = target.startsWith("/") ? target.slice(1) : "xl/" + target;
      const rows = tags(xml(parts.get(path) || "<x/>"), "row").map((row) => {
        const cells: string[] = [];
        for (const c of tags(row, "c")) {
          const col = colIndex(
            c.getAttribute("r")?.match(/^[A-Z]+/)?.[0] || "A",
          );
          const raw = tags(c, "v")[0]?.textContent || "";
          cells[col] =
            c.getAttribute("t") === "s"
              ? strings[Number(raw)] || ""
              : c.getAttribute("t") === "inlineStr"
                ? tags(c, "t")
                    .map((t) => t.textContent)
                    .join("")
                : raw;
        }
        return cells;
      });
      return { name: sheet.getAttribute("name") || file.name, rows };
    },
  );
}
function delimited(text: string, sep: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    v = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === "\n")) {
      row.push(v.trim());
      v = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else v += c;
  }
  row.push(v.trim());
  rows.push(row);
  return rows;
}
export async function readText(file: File) {
  if (/\.pdf$/i.test(file.name)) return (await pdfText(file, () => {})).text;
  if (/\.(xlsx|docx)$/i.test(file.name)) return officeText(file);
  return file.text();
}
const nbs: Record<string, string> = {
  C: "Demolition and alterations",
  D: "Groundwork",
  E: "Concrete",
  F: "Masonry",
  G: "Structural work",
  H: "Cladding",
  J: "Waterproofing",
  K: "Linings and partitions",
  L: "Doors and windows",
  M: "Finishes",
  N: "Fixtures and equipment",
  P: "Building fabric",
  Q: "External works",
  R: "Plumbing and drainage",
  S: "Piped services",
  T: "Mechanical services",
  U: "Ventilation",
  V: "Electrical services",
  W: "Communications and security",
  Y: "Building services",
  Z: "Fabrication",
};
const packageForCode: Record<string, string> = {
  C20: "Demolition & Strip Out",
  C90: "Demolition & Strip Out",
  D20: "Groundworks & Drainage",
  R12: "Groundworks & Drainage",
  K10: "Partitions & Dry Lining",
  K11: "Partitions & Dry Lining",
  K13: "Partitions & Dry Lining",
  G20: "Glazed Partitions & Glazing",
  L40: "Glazed Partitions & Glazing",
  L20: "Doors, Shutters & Hatches",
  M50: "Flooring",
  M60: "Painting & Decoration",
  T10: "Mechanical Services",
  T13: "Mechanical Services",
  T31: "Mechanical Services",
  T60: "Mechanical Services",
  V20: "Electrical Services",
  V21: "Electrical Services",
  V40: "Electrical Services",
  W20: "ICT / AV Installations",
  W30: "ICT / AV Installations",
  N10: "FFE & Bespoke Joinery",
  N11: "FFE & Bespoke Joinery",
  Z10: "FFE & Bespoke Joinery",
  N13: "Sanitary Appliances",
  Q25: "External Works & Landscaping",
  Q30: "External Works & Landscaping",
};
function codeTrade(code: string) {
  return packageForCode[code] || nbs[code[0]];
}
const standardHeadings: Record<string, string> = {
  preambles: "General Items",
  preliminaries: "General Items",
  demolitions: "Demolition & Strip Out",
  "proprietary linings & partitions": "Partitions & Dry Lining",
  "doors, shutters & hatches": "Doors, Shutters & Hatches",
  "mechanical services": "Mechanical Services",
  "electrical services": "Electrical Services",
  "ict / av installations": "ICT / AV Installations",
};
export async function parseSchedule(
  file: File,
  method: Method,
  prelims: boolean,
  bwic: boolean,
) {
  let sheets: Sheet[];
  if (/\.xlsx$/i.test(file.name)) {
    const all = await excelSheets(file);
    const named = all.filter((s) =>
      /\bsow\b|schedule of works|bill of quantities|\bboq\b/i.test(s.name),
    );
    sheets = named.length
      ? named
      : all.filter(
          (s) =>
            !/(example|summary|cover)/i.test(s.name) &&
            (prelims || !/prelim/i.test(s.name)),
        );
  } else {
    const text = (await readText(file)).replace(/^\uFEFF/, "");
    const groups = /\.(csv|tsv)$/i.test(file.name)
      ? delimited(
          text,
          text.includes("\t")
            ? "\t"
            : text.includes(";") && !text.includes(",")
              ? ";"
              : ",",
        )
      : text.split(/\r?\n/).map((l) => {
          const match = l
            .trim()
            .match(/^(\d+(?:\.\d+)*[a-z]?|[A-Z]\d{2}(?:\/\d+)?)\s+(.+)/i);
          if (!match) return ["", l.trim()];
          const amount = match[2].match(
            /^(.*?)\s+(\d+(?:[.,]\d+)?)\s+(m²|m2|m³|m3|m|nr|no|item|sum|kg)\s*$/i,
          );
          return [
            match[1],
            amount?.[1] || match[2],
            "",
            amount?.[2] || "",
            amount?.[3] || "",
          ];
        });
    sheets = [{ name: file.name, rows: groups }];
  }
  const rows: ScheduleRow[] = [],
    seen = new Map<string, number>();
  const crossRefs = new Map<string, string[]>();
  for (const sheet of sheets) {
    const header = sheet.rows.findIndex((r) =>
      r.some((c) =>
        /^(description|work item|description of works)$/i.test(c?.trim()),
      ),
    );
    const h =
      header >= 0 ? sheet.rows[header].map((c) => c.trim().toLowerCase()) : [];
    const column = (re: RegExp, fallback: number) => {
      const i = h.findIndex((c) => !!c && re.test(c));
      return i < 0 ? fallback : i;
    };
    const ri = column(/^(ref|reference|item no\.?|item ref|item)$/, 0),
      di = column(/description|work item/, 1),
      qi = column(/^(qty|quantity)$/i, 3),
      ui = column(/^unit(s)?$/, 4),
      ti = column(/^trade$/, -1),
      pi = column(/package/, -1);
    let section = /prelim/i.test(sheet.name) ? "Preliminaries" : "",
      context = "";
    for (const [i, r] of sheet.rows.entries()) {
      if (i <= header) continue;
      let ref = (r[ri] || "").trim();
      const desc = (r[di] || "").trim(),
        qty = r[qi] || "",
        unit = r[ui] || "";
      if (!desc) continue;
      if (!ref) {
        if (!qty && !unit) context = desc;
        continue;
      }
      if (!h.length && /^\d+$/.test(ref) && !qty && !unit) {
        section = desc;
        context = "";
        continue;
      }
      if (
        !h.length &&
        !/^\d+(?:\.\d+)*[a-z]?$|^[A-Z]\d{2}(?:\/\d+)?$/i.test(ref)
      )
        continue;
      if (/^\d+\.\d{8,}$/.test(ref))
        ref = String(Number(Number(ref).toFixed(5)));
      if (!prelims && /preliminar|preambles/i.test(section + " " + desc))
        continue;
      if (
        !bwic &&
        /builder.?s?.? work in connection|\bbwic\b/i.test(section + " " + desc)
      )
        continue;
      const code = (ref + " " + desc + " " + context + " " + section)
        .toUpperCase()
        .match(/\b[C-Z]\d{2}\b/)?.[0];
      const heading = standardHeadings[section.toLowerCase()] || section;
      const trade =
        r[ti] ||
        (method !== "Section headings only" && code && codeTrade(code)) ||
        (method !== "NBS codes only" && heading) ||
        "Unassigned";
      const n = (seen.get(ref) || 0) + 1;
      seen.set(ref, n);
      const distinct = [
        ...new Set(
          (desc.toUpperCase().match(/\b[C-Z]\d{2}\b/g) || [])
            .map(codeTrade)
            .filter(Boolean),
        ),
      ];
      if (method !== "Section headings only" && distinct.length > 1)
        crossRefs.set(n === 1 ? ref : ref + " [" + n + "]", distinct);
      rows.push({
        section,
        ref: n === 1 ? ref : ref + " [" + n + "]",
        sourceRef: ref,
        description: context && !h.length ? context + "\n" + desc : desc,
        qty,
        unit,
        trade,
        package: r[pi] || trade,
        confidence: r[ti] ? 100 : trade === "Unassigned" ? 0 : code ? 95 : 85,
        source: file.name + " · " + sheet.name + " · row " + (i + 1),
      });
    }
  }
  if (!rows.length)
    throw Error(
      "No referenced schedule items found. Choose a priced schedule or a table with Ref and Description columns.",
    );
  for (const row of rows) {
    const related = crossRefs.get(row.ref);
    if (related)
      row.support = related
        .filter((t) => t !== row.trade)
        .map((trade) => ({ trade, scope: "" }));
  }
  return rows;
}
