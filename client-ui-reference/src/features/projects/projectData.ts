import { assignedMembers } from "../settings/companyMembers";
import { tenderProgress } from "../estimating/work";
import {
  isTenderProgress,
  type ProjectStatus,
  type Tender,
} from "./TenderIntake";

import { londonDemoTenders } from "./londonDemoTenders";

export type Project = [string, string, string, number, string];
export const projects: Project[] = [
  ["Northbridge Civic Centre", "Northbridge Council", "£4.8m", 74, "24 Oct"],
  ["Riverside Health Campus", "NHS Estates", "£7.2m", 48, "02 Nov"],
  ["Meridian Logistics Hub", "Meridian Group", "£3.1m", 92, "19 Oct"],
  ["Westfield Learning Quarter", "Westfield Trust", "£5.6m", 31, "18 Nov"],
];

export const tenderStorageKey = "autotender-imported-projects-v1";

export function readTenders(): Tender[] {
  let saved: Tender[] = [];
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(tenderStorageKey) ?? "[]",
    );
    if (Array.isArray(value)) {
      saved = value
        .filter((item) => typeof item?.id === "string")
        .map((tender: Tender) => {
          const members = assignedMembers(tender);
          return {
            ...tender,
            teamMemberEmails: members.map(([, email]) => email),
            participants: members
              .map(([name, , role]) => [name, role].filter(Boolean).join(" - "))
              .join("\n"),
          };
        });
    }
  } catch {
    // Defaults are still available when storage cannot be read.
  }
  const savedIds = new Set(saved.map(({ id }) => id));
  return [
    ...saved.map((tender) =>
      tender.status === "Completed" &&
      tender.outcome !== "Won" &&
      tender.outcome !== "Lost"
        ? { ...tender, status: "Awaiting outcome" as const }
        : tender,
    ),
    ...londonDemoTenders.filter(({ id }) => !savedIds.has(id)),
  ];
}

export const sampleProjectStatuses: ProjectStatus[] = [
  "New",
  "In progress",
  "In progress",
  "In progress",
];

export type ProjectResult = { submitted?: boolean } & Pick<
  Tender,
  "outcome" | "lossFeedback" | "progress" | "outcomeAttachment" | "outcomeNotes"
>;
const sampleResultsKey = "autotender-sample-results-v1";

export function readSampleResults(): Record<number, ProjectResult> {
  try {
    const data = JSON.parse(localStorage.getItem(sampleResultsKey) ?? "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

export function saveSampleResults(results: Record<number, ProjectResult>) {
  try {
    localStorage.setItem(sampleResultsKey, JSON.stringify(results));
    return true;
  } catch {
    return false;
  }
}

export function projectRows(tenders = readTenders()) {
  const results = readSampleResults();
  return [
    ...projects.map(([title, client, value, progress, deadline], index) => ({
      id: `sample-${index}`,
      title,
      client,
      value,
      progress: tenderProgress(
        "sample-" + index,
        results[index]?.outcome
          ? "Completed"
          : results[index]?.submitted
            ? "Awaiting outcome"
            : sampleProjectStatuses[index],
        isTenderProgress(results[index]?.progress)
          ? results[index].progress
          : progress,
      ),
      deadline,
      status: results[index]?.outcome
        ? ("Completed" as const)
        : results[index]?.submitted
          ? ("Awaiting outcome" as const)
          : sampleProjectStatuses[index],
      scope: "",
      outcome: results[index]?.outcome,
      lossFeedback: results[index]?.lossFeedback,
      calendarDate: `${deadline} 2026`,
    })),
    ...tenders.map((tender) => ({
      id: tender.id,
      title: tender.title,
      client: tender.client,
      value: tender.value,
      progress: tenderProgress(
        tender.id,
        tender.status ?? "New",
        isTenderProgress(tender.progress) ? tender.progress : 0,
        tender.files?.length,
        tender.registers?.contractTerms?.length,
      ),
      deadline: tender.deadline,
      status: tender.status ?? "New",
      scope: tender.scope,
      outcome: tender.outcome,
      lossFeedback: tender.lossFeedback,
      calendarDate: tender.deadline,
    })),
  ];
}

export function parseProjectValue(value: string): number | null {
  const match = value
    .replaceAll(",", "")
    .trim()
    .match(/^£\s*(\d+(?:\.\d+)?)\s*([mk])?$/i);
  if (!match) return null;
  const unit = match[2]?.toLowerCase();
  const pounds =
    Number(match[1]) * (unit === "m" ? 1_000_000 : unit === "k" ? 1_000 : 1);
  return Number.isFinite(pounds) ? pounds : null;
}

export function isActiveBid(status?: string) {
  return !status || status === "New" || status === "In progress";
}

export function activePipelineValue(tenders: Tender[]) {
  return projectRows(tenders)
    .filter(({ status }) => isActiveBid(status))
    .reduce((total, { value }) => total + (parseProjectValue(value) ?? 0), 0);
}
