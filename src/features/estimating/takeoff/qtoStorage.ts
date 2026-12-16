import type { AutoCountMatch, AutoCountRoi } from "@/services/autoCountService";

/** A box the user drew, in backend page space, on a 1-based page. */
export type CommittedRoi = { pageNumber: number; roi: AutoCountRoi };

/** The last Auto Count (or Search Text) result for a drawing. */
export type MatchResult = CommittedRoi & { matches: AutoCountMatch[] };

type StoredMatchResult = MatchResult & { v: 1; source?: "searchText" };

// Same session keys as the live app, one per project and drawing.
const autoCountKey = (jobId: string, path: string) =>
  `qto-autocount:v1:${jobId}:${encodeURIComponent(path)}`;

export function saveQtoAutoCount(
  jobId: string,
  path: string,
  data: MatchResult,
  source?: "searchText",
): void {
  try {
    const stored: StoredMatchResult = {
      v: 1,
      ...data,
      ...(source ? { source } : {}),
    };
    sessionStorage.setItem(autoCountKey(jobId, path), JSON.stringify(stored));
  } catch {
    /* storage full or blocked */
  }
}

export function loadQtoAutoCount(
  jobId: string,
  path: string,
): (MatchResult & { source?: "searchText" }) | null {
  if (!jobId || !path) return null;
  try {
    const raw = sessionStorage.getItem(autoCountKey(jobId, path));
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<StoredMatchResult>;
    if (
      p.v !== 1 ||
      typeof p.pageNumber !== "number" ||
      !p.roi ||
      !Array.isArray(p.matches)
    )
      return null;
    return {
      pageNumber: p.pageNumber,
      roi: p.roi,
      matches: p.matches,
      ...(p.source === "searchText" ? { source: p.source } : {}),
    };
  } catch {
    return null;
  }
}

export function clearQtoAutoCount(jobId: string, path: string): void {
  try {
    sessionStorage.removeItem(autoCountKey(jobId, path));
  } catch {
    /* ignore */
  }
}
