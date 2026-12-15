// Read the relevant XML parts only. The expanded-size cap also applies while inflating.
export async function zipBytes(file: File, select: (path: string) => boolean) {
  const buffer = await file.arrayBuffer(),
    view = new DataView(buffer),
    bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder(),
    parts = new Map<string, Uint8Array<ArrayBuffer>>();
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    view.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < Math.max(0, bytes.length - 65557)) return parts;
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true),
    budget = 100 * 1024 * 1024;
  for (let i = 0; i < count && pos + 46 <= bytes.length; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const nameSize = view.getUint16(pos + 28, true),
      path = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameSize));
    const method = view.getUint16(pos + 10, true),
      offset = view.getUint32(pos + 42, true);
    const compressed = view.getUint32(pos + 20, true),
      size = view.getUint32(pos + 24, true);
    pos +=
      46 +
      nameSize +
      view.getUint16(pos + 30, true) +
      view.getUint16(pos + 32, true);
    if (!select(path)) continue;
    if (size > budget || offset + 30 > bytes.length)
      throw Error("Office XML exceeds the local reader limit.");
    const start =
      offset +
      30 +
      view.getUint16(offset + 26, true) +
      view.getUint16(offset + 28, true);
    if (start + compressed > bytes.length || ![0, 8].includes(method))
      throw Error("Unsupported Office stream.");
    const blob = new Blob([buffer.slice(start, start + compressed)]);
    const reader = (
      method === 8
        ? blob.stream().pipeThrough(new DecompressionStream("deflate-raw"))
        : blob.stream()
    ).getReader();
    let length = 0;
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > budget || length > size) {
        await reader.cancel();
        throw Error("Document exceeds the local extraction limit.");
      }
      chunks.push(new Uint8Array(value));
    }
    budget -= length;
    parts.set(path, new Uint8Array(await new Blob(chunks).arrayBuffer()));
  }
  return parts;
}
export async function zipParts(file: File, select: (path: string) => boolean) {
  const parts = await zipBytes(file, select),
    decoder = new TextDecoder();
  return new Map(
    Array.from(parts, ([key, value]) => [key, decoder.decode(value)]),
  );
}
const tags = (e: Element | Document, name: string) =>
  Array.from(e.getElementsByTagNameNS("*", name));
export async function officeText(file: File, sourceLocations = false) {
  const parts = await zipParts(
    file,
    (p) =>
      /^word\/(document|header\d+|footer\d+|footnotes|endnotes|comments)\.xml$/.test(
        p,
      ) ||
      [
        "xl/sharedStrings.xml",
        "xl/workbook.xml",
        "xl/_rels/workbook.xml.rels",
      ].includes(p) ||
      /^xl\/worksheets\/sheet\d+\.xml$/.test(p),
  );
  const parse = (xml: string) =>
    new DOMParser().parseFromString(xml, "application/xml");
  if (parts.has("word/document.xml")) {
    const main = parts.get("word/document.xml")!;
    const texts = [
      main,
      ...[...parts]
        .filter(([name]) => name !== "word/document.xml")
        .map(([, xml]) => xml),
    ];
    return texts
      .map((xml) =>
        tags(parse(xml), "p")
          .map((p) =>
            tags(p, "t")
              .map((t) => t.textContent)
              .join(""),
          )
          .join("\n"),
      )
      .join("\n");
  }
  const strings = tags(
    parse(parts.get("xl/sharedStrings.xml") || "<sst/>"),
    "si",
  ).map((s) => s.textContent || "");
  const relations = new Map(
    tags(
      parse(parts.get("xl/_rels/workbook.xml.rels") || "<Relationships/>"),
      "Relationship",
    ).map((r) => [r.getAttribute("Id"), r.getAttribute("Target") || ""]),
  );
  const names = new Map(
    tags(parse(parts.get("xl/workbook.xml") || "<workbook/>"), "sheet").map(
      (s) => {
        const target = relations.get(s.getAttribute("r:id")) || "";
        return [
          target.startsWith("/") ? target.slice(1) : "xl/" + target,
          s.getAttribute("name") || target,
        ];
      },
    ),
  );
  const sheets: string[] = [];
  for (const [path, xml] of parts)
    if (path.startsWith("xl/worksheets/")) {
      const lines: string[] = [];
      for (const row of tags(parse(xml), "row")) {
        const cells = tags(row, "c").map((c) => {
          const raw = tags(c, "v")[0]?.textContent || "",
            formula = tags(c, "f")[0]?.textContent;
          const value =
            c.getAttribute("t") === "s"
              ? strings[Number(raw)] || ""
              : c.getAttribute("t") === "inlineStr"
                ? tags(c, "t")
                    .map((t) => t.textContent)
                    .join("")
                : raw;
          return sourceLocations && formula
            ? (value ? value + " " : "") + "[=" + formula + "]"
            : value;
        });
        if (!cells.some(Boolean)) continue;
        const line = cells.join(cells.length === 2 ? ": " : "\t");
        lines.push(
          sourceLocations
            ? "Row " + (row.getAttribute("r") || "?") + " | " + line
            : line,
        );
      }
      sheets.push(
        (sourceLocations ? "Sheet: " + (names.get(path) || path) + "\n" : "") +
          lines.join("\n"),
      );
    }
  return sheets.join(sourceLocations ? "\n\f\n" : "\n");
}
