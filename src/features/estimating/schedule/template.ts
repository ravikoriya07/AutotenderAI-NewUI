import { zipBytes } from "../../../shared/officeText";
const workbookPath = "xl/workbook.xml",
  relsPath = "xl/_rels/workbook.xml.rels",
  typesPath = "[Content_Types].xml";
const relationship =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const entries = (xml: Document, name: string) => [
  ...xml.getElementsByTagNameNS("*", name),
];
export async function loadWorkbookTemplate(file: File) {
  const parts = await zipBytes(file, () => true);
  function parse(key: string) {
    const doc = new DOMParser().parseFromString(
      new TextDecoder().decode(parts.get(key)),
      "application/xml",
    );
    if (doc.getElementsByTagName("parsererror").length)
      throw Error("Choose an unencrypted .xlsx workbook template.");
    return doc;
  }
  const workbook = parse(workbookPath),
    rels = parse(relsPath),
    types = parse(typesPath);
  const container = entries(workbook, "sheets")[0];
  if (
    !container ||
    !entries(types, "Override").some((el) =>
      el.getAttribute("ContentType")?.endsWith("spreadsheetml.sheet.main+xml"),
    )
  )
    throw Error("Choose an .xlsx workbook template.");
  const sheets = entries(workbook, "sheet"),
    ids = new Set(
      entries(rels, "Relationship").map((el) => el.getAttribute("Id")),
    );
  let index = Math.max(
    0,
    ...sheets.map((el) => Number(el.getAttribute("sheetId")) || 0),
  );
  const output: Record<string, string | Uint8Array<ArrayBuffer>> =
    Object.fromEntries(parts);
  const serializer = new XMLSerializer();
  return {
    names: sheets.map((s) => s.getAttribute("name") || ""),
    append(name: string, data: string) {
      let rid = "",
        target = "";
      do {
        index++;
        rid = "atSheet" + index;
        target = "worksheets/at-sheet" + index + ".xml";
      } while (ids.has(rid) || "xl/" + target in output);
      ids.add(rid);
      output["xl/" + target] = data;
      const sheet = workbook.createElementNS(container.namespaceURI, "sheet");
      sheet.setAttribute("name", name);
      sheet.setAttribute("sheetId", String(index));
      sheet.setAttributeNS(relationship, "r:id", rid);
      container.append(sheet);
      const rel = rels.createElementNS(
        rels.documentElement.namespaceURI,
        "Relationship",
      );
      rel.setAttribute("Id", rid);
      rel.setAttribute("Type", relationship + "/worksheet");
      rel.setAttribute("Target", target);
      rels.documentElement.append(rel);
      const part = types.createElementNS(
        types.documentElement.namespaceURI,
        "Override",
      );
      part.setAttribute("PartName", "/xl/" + target);
      part.setAttribute(
        "ContentType",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml",
      );
      types.documentElement.append(part);
    },
    finish() {
      entries(workbook, "calcPr")[0]?.setAttribute("fullCalcOnLoad", "1");
      for (const [key, xml] of [
        [workbookPath, workbook],
        [relsPath, rels],
        [typesPath, types],
      ] as const)
        output[key] = serializer.serializeToString(xml);
      return output;
    },
  };
}
