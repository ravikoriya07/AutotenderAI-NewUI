import type { Tender, TenderRecord } from "./TenderIntake";

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
export function specificationSuppliers(
  files: Tender["files"],
  texts: Record<string, string> = {},
) {
  const suppliers = new Map<string, TenderRecord>();
  for (const file of files) {
    if (/(?:^|[\\/])(?:superseded|withdrawn|archive)[\\/]/i.test(file.name))
      continue;
    const text = texts[file.name] ?? file.text ?? "";
    if (!/product reference\s*:/i.test(text)) continue;
    for (const block of text
      .split(
        /(?:^|\n)[ \t]*(?:\d+[.\d]*\s+)?(?:Manufacturer|Supplier)[ \t]*:[ \t]*/i,
      )
      .slice(1)) {
      const [first, ...lines] = block.split(/\r?\n/).slice(0, 25);
      const name = clean(first);
      if (
        !name ||
        name.length > 100 ||
        /^(?:as |to be |tbc\b|submit\b|contractor|refer\b)/i.test(name)
      )
        continue;
      const fields: Record<string, string> = {};
      let inAddress = false;
      for (const line of lines) {
        const match = line
          .trim()
          .match(
            /^(?:\d+[.\d]*\s+)?(Product reference|Email|Telephone|Phone|Web(?:site)?|Address)\s*:\s*(.*)$/i,
          );
        if (match) {
          const key = match[1].toLowerCase();
          fields[key] = clean(match[2]);
          inAddress = key === "address";
          if (key === "product reference") break;
        } else if (inAddress && line.trim() && !/^\s*\d+[.\d]*\s|:/.test(line))
          fields.address += "\n" + line.trim();
        else inAddress = false;
      }
      const product = fields["product reference"];
      if (
        !product ||
        product.length > 240 ||
        /^(?:tbc|as above|submit proposals?)\.?$/i.test(product)
      )
        continue;
      const id = "spec:" + name.toLowerCase();
      const row = suppliers.get(id) ?? { id, name, detail: "", status: "" };
      if (!row.detail.split("\n").includes(product))
        row.detail = [row.detail, product].filter(Boolean).join("\n");
      row.phone ||= fields.telephone || fields.phone;
      row.email ||= fields.email;
      row.website ||= fields.web || fields.website;
      row.address ||= fields.address;
      suppliers.set(id, row);
    }
  }
  return [...suppliers.values()];
}
