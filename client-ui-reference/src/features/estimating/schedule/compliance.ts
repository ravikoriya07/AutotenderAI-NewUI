import type { ScheduleRow } from "../work";

export type Finding = {
  group: "Document to schedule" | "Schedule to documents" | "Document review";
  reference: string;
  source: string;
  extract: string;
};
export type ReviewReport = {
  findings: Finding[];
  checked: number;
  unreadable: string[];
  matched: number;
};
export const sourceCodes = (text: string) =>
  Array.from(
    text.matchAll(/\b([A-Z]\d{2})(?:\/(\d{2,4}[A-Z]?))?\b/gi),
    (m) => ({ code: m[0].toUpperCase(), at: m.index! }),
  );
function references(text: string, register = false) {
  const codes = sourceCodes(text);
  for (const m of text.matchAll(
    /\b(?:drawing|dwg)(?:\s+(?:no\.?|ref\.?))?[:\s]+([A-Z][A-Z0-9]*(?:[-_][A-Z0-9]+)+)\b/gi,
  ))
    codes.push({
      code: m[1].toUpperCase(),
      at: m.index! + m[0].lastIndexOf(m[1]),
    });
  if (register) {
    for (const m of text.matchAll(/\b[A-Z0-9]+(?:[-_][A-Z0-9]+)+\b/g)) {
      if (
        /[A-Z]/.test(m[0]) &&
        /\d/.test(m[0]) &&
        !codes.some((c) => c.at === m.index && c.code === m[0])
      )
        codes.push({ code: m[0], at: m.index });
    }
  }
  return codes;
}
function excerpt(text: string, at: number) {
  return text
    .slice(Math.max(0, at - 55), at + 135)
    .replace(/\s+/g, " ")
    .trim();
}
export function checkReferences(
  rows: ScheduleRow[],
  docs: { name: string; text: string }[],
  unreadable: string[],
): ReviewReport {
  const findings: Finding[] = [],
    scheduleTokens = new Set<string>(),
    documentTokens = new Set<string>();
  const remember = (set: Set<string>, code: string) => {
    set.add(code);
    if (code.includes("/")) set.add(code.split("/")[0]);
  };
  const schedule = rows.map((r) => {
    const text = [r.sourceRef || r.ref, r.section, r.description]
      .filter(Boolean)
      .join(" ");
    const refs = references(text);
    for (const v of refs) remember(scheduleTokens, v.code);
    return { r, text, refs };
  });
  const scheduleText = schedule.map((row) => row.text.toUpperCase()).join("\n");
  const hasIdentifier = (text: string, code: string) =>
    new RegExp("(?<![A-Z0-9_-])" + code + "(?![A-Z0-9_-])").test(text);
  const documentText = docs.map((doc) => doc.text.toUpperCase());
  let matched = 0;
  for (const doc of docs) {
    const seen = new Set<string>();
    for (const { code, at } of references(
      doc.text,
      /drawing[ _-]*(schedule|register)|\bregister\b/i.test(doc.name),
    )) {
      remember(documentTokens, code);
      if (seen.has(code)) continue;
      seen.add(code);
      if (
        scheduleTokens.has(code) ||
        (/[-_]/.test(code) && hasIdentifier(scheduleText, code))
      ) {
        matched++;
        continue;
      }
      findings.push({
        group: "Document to schedule",
        reference: code,
        source: doc.name,
        extract: excerpt(doc.text, at),
      });
    }
  }
  if (docs.length)
    for (const { r, text, refs } of schedule) {
      const seen = new Set<string>();
      for (const { code, at } of refs) {
        if (seen.has(code)) continue;
        seen.add(code);
        if (documentTokens.has(code)) continue;
        // Drawing registers frequently list identifiers without a "drawing" prefix.
        if (
          /[-_]/.test(code) &&
          documentText.some((text) => hasIdentifier(text, code))
        )
          continue;
        findings.push({
          group: "Schedule to documents",
          reference: (r.sourceRef || r.ref) + " · " + code,
          source: r.source || "Schedule",
          extract: excerpt(text, at),
        });
      }
    }
  return { findings, checked: docs.length, unreadable, matched };
}
