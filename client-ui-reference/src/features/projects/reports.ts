import {
  canonicalLabel,
  missingValue,
  summaryFacts,
  summaryLabels,
  tidyValue,
  worksText,
} from "./summaryFields";
import { getSourceText } from "../../shared/sourceStore";
import type { PackFacts } from "./reviewDocuments";
import type { Tender } from "./TenderIntake";
import { projects, type Project } from "./projectData";
export const sampleSummary: string[][] = [
  ["Project name", "Northbridge Civic Centre"],
  ["Tender return date", "24 October 2026 at 5:00 PM"],
  ["Clarification deadline", "20 October 2026 at 12:00 PM"],
  ["Client", "Northbridge Council"],
  ["Client contact", "Sarah Mitchell · sarah.mitchell@northbridge.gov.uk"],
  ["Contract administrator", "Ridge & Partners LLP"],
  ["Principal designer", "Matthew Harrison · 07827 303 365"],
  ["M&amp;E and structural engineers", "Ridge & Partners LLP"],
  ["Quantity surveyor", "Turner Cost Consulting"],
  ["Project budget", "£4,800,000"],
  ["Project address", "Civic Square Northbridge London N10 3PE"],
  [
    "Project description",
    "Refurbishment and extension of the existing civic centre to create a modern, accessible public facility. The project includes structural alterations, new community spaces, upgraded offices and complete renewal of building services. Works will be delivered while parts of the building remain operational, requiring careful phasing, stakeholder coordination and robust public-safety controls.",
  ],
  [
    "Works",
    "Interior Strip-out of existing finishes, fixtures and redundant services New partitions, ceilings, flooring and fitted joinery Replacement of mechanical, electrical and public-health systems Full decoration and accessibility upgrades Exterior New two-storey civic extension and link corridor Roof renewal, insulation and window replacement External works, drainage and landscaped public realm",
  ],
  [
    "Phasing",
    "Phase 1 — enabling works and occupied-area decant. Phase 2 — main refurbishment, extension and external works.",
  ],
  ["Design & mobilisation period", "November–December 2026"],
  ["Start date", "11 January 2027"],
  ["Completion date", "29 October 2027"],
  ["Contract period", "42 weeks"],
  ["Price / quality", "60% Quality / 40% Price"],
  [
    "Evaluation methodology",
    "Quality responses scored 0–5 and moderated by the client panel. Commercial score calculated against the lowest compliant tender.",
  ],
  [
    "Pricing methodology",
    "Fully quantified pricing schedule with contractor-designed portions identified separately.",
  ],
  ["Form of tender", "Binding"],
  ["Tender validity", "90 days"],
  [
    "Contract type",
    "JCT Intermediate Building Contract with Contractor's Design 2024",
  ],
];
export const sampleTerms = [
  [
    "Payment terms",
    "Monthly progress payments, 5% retention",
    "Acceptable",
    "Low risk",
    "green",
  ],
  [
    "Completion date",
    "42 weeks from notice to proceed",
    "Tight",
    "Medium risk",
    "amber",
  ],
  [
    "Liquidated damages",
    "£7,500 per week for delays",
    "Concerning",
    "High risk",
    "red",
  ],
  [
    "Change orders",
    "Written approval required; 12.5% markup allowed",
    "Acceptable",
    "Low risk",
    "green",
  ],
  [
    "Insurance requirements",
    "£10m public liability; £5m professional indemnity",
    "Standard",
    "Low risk",
    "grey",
  ],
] as const;

function orderedSummary(values: Map<string, string>) {
  const labels = [
    ...summaryLabels,
    ...[...values.keys()].filter((label) => !summaryLabels.includes(label)),
  ];
  return labels.map((label) => {
    let value = values.get(label) || missingValue;
    const money =
      label === "Project Budget" &&
      value.match(/^(£|GBP\s*|EUR\s*|USD\s*|\$|€)?([\d,]+(?:\.\d+)?)$/i);
    if (money) {
      const currency =
        (
          { EUR: "EUR", USD: "USD", $: "USD", "€": "EUR" } as Record<
            string,
            string
          >
        )[money[1]?.trim().toUpperCase()] || "GBP";
      value = new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(Number(money[2].replaceAll(",", "")));
    }
    const date =
      /Date|Deadline|^Sectional Completion$|^Award$/.test(label) &&
      value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (date) {
      const year =
        date[3].length === 2 ? 2000 + Number(date[3]) : Number(date[3]);
      const day = new Date(
        Date.UTC(year, Number(date[2]) - 1, Number(date[1])),
      );
      if (
        day.getUTCMonth() === Number(date[2]) - 1 &&
        day.getUTCDate() === Number(date[1])
      )
        value = day.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        });
    }
    return [label, value];
  });
}

export function sampleProjectSummary(project: Project) {
  const [title, client, value, , deadline] = project;
  const basic = [
    ["Project Name", title],
    ["Client", client],
    ["Project Budget", value],
    ["Tender Return Date", deadline],
  ];
  const rows = project === projects[0] ? sampleSummary : basic;
  return orderedSummary(
    new Map(
      rows.map(([label, value]) => [canonicalLabel(label), tidyValue(value)]),
    ),
  );
}

export function tenderSummary(
  tender: Tender,
  fullFacts: PackFacts = {},
): string[][] {
  const values = new Map<string, string>();
  function put(label: string, raw?: string) {
    if (raw && raw.trim() && raw.trim() !== "-")
      values.set(canonicalLabel(label), tidyValue(raw));
  }
  for (const [label, fact] of Object.entries({ ...fullFacts, ...tender.facts }))
    put(label, fact.value);
  put("Project Name", tender.title);
  put("Project Description", tender.scope);
  put("Project Budget", tender.value);
  put("Client", tender.client);
  put("Tender Return Date", tender.deadline);
  const price = tender.priceQuality || values.get("Price / Quality");
  const social = tender.socialValue || values.get("Social Value");
  const weighting = tender.evidence?.priceQuality?.inclusion;
  if (price || social) {
    values.delete("Social Value");
    const parts = [price];
    if (social && !/social value/i.test(price || "")) {
      parts.push(
        weighting && weighting.social === social
          ? social + " Social Value (within Quality)"
          : /social value/i.test(social)
            ? social
            : social + " Social Value",
      );
    }
    put("Price / Quality", parts.filter(Boolean).join(" / "));
  }
  const works =
    values.get("Works") ||
    (/(?:mechanical|electrical|fabric|internal) works\s*:/i.test(tender.scope)
      ? tender.scope
      : "");
  if (works) put("Works", worksText(works));
  put("Project status", tender.status ?? "New");
  return orderedSummary(values);
}

const factCache = new WeakMap<Tender["files"], Promise<PackFacts>>();
export function savedSummaryFacts(tender: Tender): Promise<PackFacts> {
  const existing = factCache.get(tender.files);
  if (existing) return existing;
  const result = getSourceText(tender.id)
    .catch(() => ({}) as Record<string, string>)
    .then((texts) => {
      const facts: PackFacts = {};
      for (const file of tender.files)
        summaryFacts(texts[file.name] || file.text, file.name, facts);
      return facts;
    });
  factCache.set(tender.files, result);
  return result;
}

export function reportRows(
  project: Project,
  tender: Tender | undefined,
  status: string,
  section: string,
  includeSummary = true,
  fullFacts: PackFacts = {},
): string[][] {
  const [title, client, value, , deadline] = project;
  const basic = [
    ["Project name", title],
    ["Client", client],
    ["Tender value", value],
    ["Submission deadline", deadline],
    ["Project status", status],
  ];
  const summary = !includeSummary
    ? basic
    : tender
      ? tenderSummary(tender, fullFacts)
      : [...sampleProjectSummary(project), ["Project status", status]];
  const rows = [[title], ["Tender Summary"], ...summary];
  if (tender)
    rows.push(
      ["Priority", tender.priority || "Medium"],
      ["Attached documents", String(tender.files.length)],
    );
  if (tender?.outcome) rows.push(["Outcome", tender.outcome]);
  if (section === "Contract Review") {
    const terms = tender
      ? (tender.registers?.contractTerms ?? []).map((r) => [
          r.name,
          r.detail,
          r.status,
        ])
      : project === projects[0]
        ? sampleTerms.map(([name, detail, state, risk]) => [
            name,
            detail,
            state,
            risk,
          ])
        : [];
    rows.push(
      [],
      ["Contract Review"],
      ["Contract term", "Review notes", "Assessment", "Risk"],
      ...terms,
    );
    if (!terms.length) rows.push(["No contract terms recorded"]);
  }
  return rows;
}
