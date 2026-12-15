// Office Open XML parts in a ZIP container, using stored entries (no compression).
const encode = (value: string) => new TextEncoder().encode(value);
export const escapeXml = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n >>> 0;
});
export function zip(
  parts: Record<string, string | Uint8Array<ArrayBuffer>>,
  type: string,
) {
  const blobs: BlobPart[] = [],
    directory: BlobPart[] = [];
  let offset = 0,
    directorySize = 0;
  for (const [name, xml] of Object.entries(parts)) {
    const path = encode(name),
      bytes = typeof xml === "string" ? encode(xml) : xml;
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    crc ^= 0xffffffff;
    const local = new Uint8Array(30),
      central = new Uint8Array(46);
    const l = new DataView(local.buffer),
      c = new DataView(central.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x800, true);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x800, true);
    for (const [view, shift] of [
      [l, 0],
      [c, 2],
    ] as const) {
      view.setUint16(12 + shift, 33, true);
      view.setUint32(14 + shift, crc, true);
      view.setUint32(18 + shift, bytes.length, true);
      view.setUint32(22 + shift, bytes.length, true);
      view.setUint16(26 + shift, path.length, true);
    }
    c.setUint32(42, offset, true);
    blobs.push(local, path, bytes);
    directory.push(central, path);
    offset += 30 + path.length + bytes.length;
    directorySize += 46 + path.length;
  }
  const end = new Uint8Array(22),
    e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, Object.keys(parts).length, true);
  e.setUint16(10, Object.keys(parts).length, true);
  e.setUint32(12, directorySize, true);
  e.setUint32(16, offset, true);
  return new Blob([...blobs, ...directory, end], { type });
}
type Cell = string | number;
const office =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (type: string, target: string) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${office}/${type}" Target="${target}"/></Relationships>`;
export function officeReport(format: "xlsx" | "docx", rows: Cell[][]) {
  const word = format === "docx";
  const doc = word ? "word/document.xml" : "xl/workbook.xml";
  const family = word ? "wordprocessingml" : "spreadsheetml";
  const mime = "application/vnd.openxmlformats-officedocument." + family;
  const sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const parts: Record<string, string> = {
    "_rels/.rels": rels("officeDocument", doc),
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/${doc}" ContentType="${mime}.${word ? "document" : "sheet"}.main+xml"/>${word ? "" : `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}.worksheet+xml"/>`}</Types>`,
  };
  if (word) {
    const p = (cell: Cell, bold: boolean) =>
      `<w:p><w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}${String(cell)
        .split(/\r?\n/)
        .map((line) => `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`)
        .join("<w:br/>")}</w:r></w:p>`;
    parts[doc] =
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${rows.map((row) => row.map((cell, i) => p(cell, i === 0)).join("")).join("")}<w:sectPr/></w:body></w:document>`;
  } else {
    parts[doc] =
      `<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets><sheet name="Project report" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    parts["xl/_rels/workbook.xml.rels"] = rels(
      "worksheet",
      "worksheets/sheet1.xml",
    );
    parts["xl/worksheets/sheet1.xml"] =
      `<worksheet xmlns="${sheet}"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="8" width="55" customWidth="1"/></cols><sheetData>${rows
        .map(
          (r, n) =>
            `<row r="${n + 1}">${r
              .map((v, i) => {
                const ref = String.fromCharCode(65 + i) + (n + 1);
                return typeof v === "number" && Number.isFinite(v)
                  ? `<c r="${ref}"><v>${v}</v></c>`
                  : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(v))}</t></is></c>`;
              })
              .join("")}</row>`,
        )
        .join("")}</sheetData></worksheet>`;
  }
  return zip(parts, mime + "." + (word ? "document" : "sheet"));
}
export function downloadReport(
  title: string,
  rows: Cell[][],
  format: "xlsx" | "docx" = "xlsx",
) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(officeReport(format, rows));
  link.href = url;
  link.download =
    title.replace(/[<>:"/\\|?*]/g, "-").slice(0, 150) + "." + format;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
