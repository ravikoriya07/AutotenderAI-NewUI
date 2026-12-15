export type ScheduleRow = {
  manualTrade?: boolean;
  section?: string;
  support?: { trade: string; scope: string }[];
  sourceRef?: string;
  source?: string;
  ref: string;
  description: string;
  qty: string;
  unit: string;
  trade: string;
  package: string;
  confidence: number;
};
export type Enquiry = {
  id: string;
  trade: string;
  recipient: string;
  body: string;
  status: "Draft" | "Sent" | "Received";
  quote?: string;
  quoteFile?: { name: string; size: number; lastModified: number };
  quoteValue?: number;
  quoteDate?: string;
};
export type Point = { x: number; y: number };
export type Trace = {
  id: string;
  sheet: string;
  kind: "area" | "wall" | "count";
  points: Point[];
};
export type Quantity = {
  trace?: Trace;
  item: string;
  quantity: number;
  unit: string;
  source: string;
};
export type Work = {
  scales?: Record<string, number>;
  enquiries: Enquiry[];
  quantities: Quantity[];
  rates: Record<string, number>;
  selected: Record<string, string>;
  checks: string[];
  notes: string;
  revisions: string[];
  shared: string[];
};
const empty = (): Work => ({
  enquiries: [],
  quantities: [],
  rates: {},
  selected: {},
  checks: [],
  notes: "",
  revisions: [],
  shared: [],
});
export function readWork(id: string): Work {
  try {
    return {
      ...empty(),
      ...JSON.parse(localStorage.getItem("autotender-work:" + id) || "{}"),
    };
  } catch {
    return empty();
  }
}
export function notifyWork(id: string) {
  window.dispatchEvent(new CustomEvent("tender-work", { detail: id }));
}
export function saveWork(id: string, update: (current: Work) => Work) {
  const next = update(readWork(id));
  localStorage.setItem("autotender-work:" + id, JSON.stringify(next));
  notifyWork(id);
  return next;
}
export function readSchedule(id: string): ScheduleRow[] {
  try {
    const rows = JSON.parse(
      localStorage.getItem("autotender-schedule:" + id) || "[]",
    );
    return Array.isArray(rows)
      ? rows.filter(
          (r) =>
            r && typeof r.description === "string" && typeof r.ref === "string",
        )
      : [];
  } catch {
    return [];
  }
}
export function saveSchedule(id: string, rows: ScheduleRow[]) {
  localStorage.setItem("autotender-schedule:" + id, JSON.stringify(rows));
  notifyWork(id);
}
export function tenderProgress(
  id: string,
  status: string,
  prior: number,
  documents = 0,
  terms = 0,
) {
  if (status === "Completed" || status === "Awaiting outcome") return 100;
  const work = readWork(id);
  const split = readSchedule(id).some(
    (r) => r.trade && r.trade !== "Unassigned",
  );
  const sent = work.enquiries.some((e) => e.status !== "Draft");
  const progress =
    (split ? 15 : 0) +
    (sent ? 10 : 0) +
    (documents ? 5 : 0) +
    (terms ? 10 : 0) +
    (work.quantities.length ? 15 : 0) +
    (Object.keys(work.rates).length ? 20 : 0) +
    Math.min(work.checks.length, 4) * 5;
  return Math.min(99, Math.max(progress, prior));
}
export function makeEnquiries(
  id: string,
  title: string,
  trades: string[],
  recipient = "",
) {
  let added = 0;
  const names = [
    ...new Set(
      trades.map((t) => t.trim()).filter((t) => t && t !== "Unassigned"),
    ),
  ];
  saveWork(id, (current) => {
    const rows = [...current.enquiries];
    for (const trade of names) {
      if (
        rows.some(
          (e) =>
            e.trade.toLowerCase() === trade.toLowerCase() &&
            e.recipient === recipient,
        )
      )
        continue;
      rows.push({
        id: crypto.randomUUID(),
        trade,
        recipient,
        status: "Draft",
        body: `Subject: ${title} – ${trade} quotation\n\nPlease provide your quotation for the ${trade.toLowerCase()} package for ${title}. Please identify exclusions, lead times and the validity of your offer.`,
      });
      added++;
    }
    return { ...current, enquiries: rows };
  });
  return added;
}

export const sampleSchedule = [
  {
    ref: "1.01",
    description: "Site establishment, welfare and temporary facilities",
    qty: "1",
    unit: "item",
    trade: "Preliminaries",
    package: "Site setup",
    confidence: 96,
  },
  {
    ref: "2.01",
    description: "Demolish existing internal partitions and finishes",
    qty: "1,240",
    unit: "m²",
    trade: "Demolition",
    package: "Strip out",
    confidence: 91,
  },
  {
    ref: "3.04",
    description: "Drywall partitions not exceeding 3m high",
    qty: "184",
    unit: "m²",
    trade: "Partitions",
    package: "Drylining",
    confidence: 88,
  },
  {
    ref: "3.08",
    description: "Glazed screens, doors and associated ironmongery",
    qty: "42",
    unit: "m²",
    trade: "Partitions",
    package: "Glazing",
    confidence: 72,
  },
  {
    ref: "5.02",
    description: "Low-temperature hot-water distribution installation",
    qty: "1",
    unit: "item",
    trade: "Mechanical",
    package: "Mechanical",
    confidence: 94,
  },
  {
    ref: "6.11",
    description: "Builders work in connection with services",
    qty: "1",
    unit: "item",
    trade: "Unassigned",
    package: "Unassigned",
    confidence: 48,
  },
];
