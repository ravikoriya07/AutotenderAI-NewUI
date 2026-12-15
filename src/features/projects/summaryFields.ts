import type { Evidence, PackFacts } from "./reviewDocuments";

// The first column is the display label. The remaining names are used in tender packs and older registers.
const definitions = [
  ["Project Name", "project title", "tender title"],
  ["Project Description", "description of the project", "nature of the works"],
  ["Project Address/es", "project address", "site address", "site location"],
  ["Works", "scope of works", "description of works"],
  ["Project Budget", "estimated project value", "estimated contract value"],
  ["Phasing", "phasing of the works", "project phasing"],
  ["Client", "employer", "contracting authority"],
  ["Client Contact", "employer contact", "buyer contact"],
  ["Contract Administrator"],
  ["CA Contact", "contract administrator contact"],
  ["Architect"],
  ["Architect Contact"],
  ["Principal Designer"],
  ["PD Contact", "principal designer contact"],
  ["QS", "quantity surveyor", "cost consultant"],
  ["QS Contact", "quantity surveyor contact"],
  ["MEP Consultant", "building services consultant"],
  ["MEP Consultant Contact"],
  [
    "Mech, Elec, and Struct Engineers",
    "M&E and structural engineers",
    "M&E engineers",
  ],
  ["Fire Engineer"],
  ["Building Control"],
  ["Tender Return Date", "submission deadline", "closing date"],
  ["Clarification Deadline", "deadline for questions"],
  ["Design & Mobilisation Period", "mobilisation period"],
  ["Start Date", "start on site", "commencement date"],
  ["Completion Date", "practical completion date"],
  ["Sectional Completion", "sectional completion date"],
  ["Contract Period", "contract duration", "construction period"],
  ["Award", "award date", "contract award date"],
  ["Contract Type", "form of contract", "contract form"],
  ["Form of Tender"],
  ["Tender Validity", "tender validity period"],
  ["Error Resolution", "correction of errors"],
  ["Contractors Design Portion", "contractor designed portion", "CDP"],
  ["Fluctuations", "fluctuations provision"],
  ["Price / Quality", "price quality split", "evaluation weighting"],
  ["Rectification Period", "defects rectification period"],
  ["Retention", "retention percentage"],
  ["Contractors Public Liability", "public liability insurance"],
  ["Contractors PI", "professional indemnity insurance"],
  ["Terrorism Cover", "terrorism insurance"],
  ["Bond", "performance bond"],
  ["Occupation", "occupancy"],
  ["Site Visit", "site visit date"],
  ["Conservation Area"],
  ["Timber Windows"],
  ["Decarbonisation Works"],
  ["Asbestos", "asbestos survey"],
  ["Other Notes", "additional notes"],
];
export const summaryLabels = definitions.map(([label]) => label);
const key = (label: string) =>
  label
    .toLowerCase()
    .replace(/&amp;/g, "&")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const aliases = new Map(
  definitions.flatMap(([label, ...names]) =>
    [label, ...names].map((name) => [key(name), label] as const),
  ),
);
export const canonicalLabel = (label: string) =>
  aliases.get(key(label)) || label;
export const missingValue = "Not stated in the documents";

export function tidyValue(text: string) {
  return text
    .replace(/\\+n/g, "\n")
    .replace(/&#(?:x0*20|32);|&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/\*\*/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}
export function worksText(text: string) {
  return tidyValue(text)
    .replace(/\s*(?:[•➢]|(?<=\s)-(?=\s))\s*/g, "\n• ")
    .replace(
      /\s*((?:Internal|Mechanical|Electrical|Fabric|External) Works\s*:)/gi,
      "\n\n$1",
    )
    .trim();
}

// The NBS Project Particulars schedule numbers each party and its own contact fields.
function projectParticulars(
  page: string,
  file: string,
  pageIndex: number,
  facts: PackFacts,
) {
  if (!/\b1\.\s*Name\s*:/i.test(page)) return;
  const parties: Record<string, [string, string][]> = {
    "employer client": [["Client", "Client Contact"]],
    "architect contract administrator": [
      ["Architect", "Architect Contact"],
      ["Contract Administrator", "CA Contact"],
    ],
    "contract administrator": [["Contract Administrator", "CA Contact"]],
    "principal designer": [["Principal Designer", "PD Contact"]],
    "quantity surveyor": [["QS", "QS Contact"]],
    "mechanical electrical engineer": [
      ["Mech, Elec, and Struct Engineers", "MEP Consultant Contact"],
    ],
    "fire engineer": [["Fire Engineer", ""]],
  };
  const flat = page.replace(/\s+/g, " ");
  const starts = [
    ...flat.matchAll(/\b\d{3}\s+([A-Za-z][^:]{1,70}?)\s+1\.\s*Name\s*:/gi),
  ];
  for (const [i, hit] of starts.entries()) {
    const targets =
      parties[
        key(hit[1])
          .replace(/\band\b/g, "")
          .replace(/\s+/g, " ")
          .trim()
      ];
    if (!targets) continue;
    const block = flat
      .slice(hit.index! + hit[0].length, starts[i + 1]?.index)
      .slice(0, 900);
    const name = block
      .split(/\s+\d+\.\s*(?:Address|Contact|Telephone|Email)\s*:/i)[0]
      .trim();
    if (
      !name ||
      name.length > 110 ||
      /^(?:TBC|to be confirmed|not applicable)$/i.test(name)
    )
      continue;
    const contact = block.match(
      /\bContact\s*:\s*(.*?)\s*\d+\.\s*(?:Telephone|Email)\s*:/i,
    )?.[1];
    const email = block.match(
      /\bEmail\s*:\s*([\w.+-]+@[\w.-]+\.[a-z]{2,})/i,
    )?.[1];
    const phone = block.match(
      /\bTelephone\s*:\s*(\+?[\d(][\d ()-]{6,}\d)(?=\s+\d+\.\s*Email|$)/i,
    )?.[1];
    for (const [role, contactLabel] of targets) {
      const ref = {
        file,
        page: pageIndex + 1,
        quote: (hit[0] + block).slice(0, 650),
      };
      facts[role] ??= { ...ref, value: name };
      const details = [contact, phone, email].filter(Boolean).join("\n");
      if (details && contactLabel)
        facts[contactLabel] ??= { ...ref, value: details };
    }
  }
}

export function summaryFacts(text: string, file: string, facts: PackFacts) {
  if (
    !text ||
    /(?:^|[\\/])(?:superseded|archive|withdrawn)(?:[\\/]|$)/i.test(file)
  )
    return;
  for (const [pageIndex, page] of text.split("\f").entries()) {
    if (/^\s*Sheet:.*(?:worked example|template|example only)/i.test(page))
      continue;
    projectParticulars(page, file, pageIndex, facts);
    const lines = tidyValue(page)
      .split("\n")
      .map((line) => line.replace(/^Row \d+ \| /, "").trim())
      .filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].replace(/^(?:\d+(?:\.\d+)*[.)]?\s+|#+\s+)/, "");
      const match = line.match(/^([^:\t=]{1,55})\s*[:\t=]\s*(.*)$/);
      const label = aliases.get(key(match ? match[1] : line));
      if (!label || facts[label]) continue;
      let value = match?.[2]?.trim() || "";
      if (!value) {
        const next = lines[i + 1];
        if (
          !next ||
          aliases.has(key(next.split(/[:\t=]/, 1)[0])) ||
          /^\d+[.)]\s/.test(next)
        )
          continue;
        value = next;
      }
      if (/^(?:n\/a|tbc|to be confirmed|-|\[.*\])$/i.test(value)) continue;
      if (
        /^(?:\d{3}\s+[A-Z]|\d+(?:\.\w+)+\s+The Contractor\b|[*]?Note:)/i.test(
          value,
        )
      )
        continue;
      if (
        label === "Award" &&
        !/^(?:anticipated\s+)?\d{1,2}(?:[/. -]|st|nd|rd|th)/i.test(value)
      )
        continue;
      if (
        label === "Rectification Period" &&
        !/\b(?:days?|weeks?|months?|years?)\b/i.test(value)
      )
        continue;
      if (
        label === "Occupation" &&
        !/occup|vacant|vacated|in use|in operation/i.test(value)
      )
        continue;
      if (
        label === "Asbestos" &&
        !/asbestos|chrysotile|amosite|crocidolite|ACMs?|survey|present|detected|identified/i.test(
          value,
        )
      )
        continue;
      if (
        (label === "Project Budget" ||
          label === "Contractors Public Liability" ||
          label === "Contractors PI") &&
        !/(?:£|GBP|EUR|USD|€|\$)\s*\d/i.test(value)
      )
        continue;
      if (
        label === "Works" ||
        label === "Project Description" ||
        label === "Other Notes" ||
        label === "Phasing"
      ) {
        let j = i + (match?.[2]?.trim() ? 1 : 2);
        for (; j < lines.length && value.length < 6500; j++) {
          const next = lines[j];
          if (
            aliases.has(key(next.split(/[:\t=]/, 1)[0])) ||
            /^\d+(?:\.\d+)*[.)]?\s+[A-Z]/.test(next)
          )
            break;
          if (
            /^[A-Z][^:]{1,55}:/.test(next) &&
            !/^(?:Internal|Mechanical|Electrical|Fabric|External) Works:/i.test(
              next,
            )
          )
            break;
          value += "\n" + next;
        }
      }
      const evidence: Evidence = {
        file,
        page: /\.pdf$/i.test(file) ? pageIndex + 1 : undefined,
        quote: line,
        value,
      };
      facts[label] = evidence;
    }
  }
}
