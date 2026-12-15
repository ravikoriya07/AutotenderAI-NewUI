import type { Tender } from "./TenderIntake";

export type Requirement = {
  id: string;
  name: string;
  detail: string;
  source: string;
  kind: "issued" | "return";
  matched?: string;
};
const base = (path: string) => path.split(/[\\/]/).pop() || path;
const norm = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const active = (path: string) =>
  !/(?:^|[\\/])(?:superseded|archive|withdrawn)(?:[\\/]|$)/i.test(path);
const refPattern = /^([A-Z]{1,3}\d{1,3}[a-z]?)(?=[\s.()_-]|$)/i;
function matchingFile(files: Tender["files"], code: string, title: string) {
  const candidates = files.filter(
    (f) =>
      active(f.name) &&
      base(f.name).match(refPattern)?.[1].toLowerCase() === code.toLowerCase(),
  );
  const terms = norm(title)
    .split(" ")
    .filter((w) => w.length >= 3);
  return candidates.find((f) =>
    terms.some((w) => norm(base(f.name).slice(code.length)).includes(w)),
  )?.name;
}
export function checkPack(tender: Tender, texts: Record<string, string>) {
  const rows = new Map<string, Requirement>();
  const files = tender.files.filter((f) => active(f.name));
  for (const f of files) {
    const name = base(f.name),
      text = texts[f.name] ?? f.text;
    if (/\b(?:index|contents)\b/i.test(name)) {
      for (const [page, part] of text.split("\f").entries()) {
        const lines = part
          .replace(/\r/g, "")
          .replace(/[^\S\n]+/g, " ")
          .split("\n");
        for (const line of lines) {
          const hit = line
            .trim()
            .match(/^(?:[-•–]\s*)?([A-Z]{1,3}\d{1,3}[a-z]?)\s+(.{3,140})$/i);
          if (!hit) continue;
          const [, code, title] = hit,
            id = "index:" + norm(f.name) + ":" + code.toLowerCase();
          const matched = matchingFile(files, code, title);
          rows.set(id, {
            id,
            name: code + " · " + title.trim(),
            detail: matched
              ? base(matched)
              : "No current filename matches this reference and title. Check for a different filename or a later issue.",
            matched,
            source: name + " · p. " + (page + 1),
            kind: "issued",
          });
        }
      }
    }
    if (/(?:tender return|submission) checklist/i.test(name)) {
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (const [i, line] of lines.entries()) {
        const hit = line.match(/^([A-Z]{1,3}\d{1,3}[a-z]?)(?:\s+(.+))?$/i);
        if (!hit) continue;
        const title = (hit[2] || lines[i + 1] || "").trim();
        if (!title || title.length > 170 || !/[a-z]{3}/i.test(title)) continue;
        const code = hit[1],
          id = "return:" + norm(f.name) + ":" + code.toLowerCase();
        const template = files.find(
          (file) =>
            base(file.name).match(refPattern)?.[1].toLowerCase() ===
            code.toLowerCase(),
        );
        rows.set(id, {
          id,
          name:
            code +
            " · " +
            title.charAt(0).toUpperCase() +
            title.slice(1).toLowerCase(),
          detail: template
            ? "Issued reference: " + base(template.name)
            : "Check the return instructions.",
          source: name,
          kind: "return",
        });
      }
    }
  }
  // Show conditions only when the instructions actually contain the corresponding wording.
  for (const f of files.filter((f) =>
    /instructions? (?:for|to) tender/i.test(base(f.name)),
  )) {
    const pages = (texts[f.name] ?? f.text).split("\f");
    for (const [i, page] of pages.entries()) {
      const flat = page.replace(/\s+/g, " ");
      if (
        /if the tenderer is a subsidiary company,? the guarantee undertaking/i.test(
          flat,
        )
      ) {
        for (const r of rows.values())
          if (r.kind === "return" && /guarantee undertaking/i.test(r.name))
            r.detail +=
              ". Applies if the tenderer is a subsidiary company (" +
              base(f.name) +
              ", p. " +
              (i + 1) +
              ").";
      }
    }
  }
  return [...rows.values()];
}

const documentTypes = [
  {
    name: "Bill of Quantities (BOQ)",
    pattern: /\b(?:bills? of quantities|boq|bq)\b/i,
  },
  {
    name: "Geotechnical Report",
    pattern:
      /\b(?:geotechnical|geotech|ground investigation|soil investigation)\b/i,
  },
];

export function missingDocumentNames(
  tender: Tender,
  texts: Record<string, string>,
  unresolved: Requirement[],
) {
  const files = tender.files.filter((f) => active(f.name));
  const titles = files.flatMap((f) => {
    const name = norm(base(f.name));
    const text = texts[f.name] ?? f.text ?? "";
    const pages = /\.xlsx?$/i.test(f.name) ? text.split("\f") : [text];
    return [
      name,
      ...pages.flatMap((page) =>
        page
          .slice(0, 2000)
          .split(/\r?\n/)
          .slice(0, 12)
          .map((line) =>
            norm(line.replace(/^(?:Sheet:\s*|Row \d+ \|\s*)/i, "")),
          )
          .filter((line) =>
            /^(?:\d+ )?(?:boq|bq|bills? of quantities|geotechnical (?:investigation |interpretative |factual )?report|(?:ground|soil) investigation report)(?: (?:boq|rev \w+))?$/i.test(
              line,
            ),
          ),
      ),
    ];
  });
  const saved = tender.registers?.documentChecklist ?? [];
  const labels = new Map<string, string>();
  function add(name: string) {
    const type = documentTypes.find((t) => t.pattern.test(norm(name)));
    const label = type?.name ?? name;
    labels.set(norm(label), label);
  }
  for (const type of documentTypes) {
    if (
      files.length &&
      !titles.some((t) => type.pattern.test(t)) &&
      !saved.some(
        (row) => row.status === "Complete" && type.pattern.test(norm(row.name)),
      )
    )
      add(type.name);
  }
  for (const row of unresolved) add(row.name);
  for (const row of saved) if (row.status === "Missing") add(row.name);
  return [...labels.values()];
}
