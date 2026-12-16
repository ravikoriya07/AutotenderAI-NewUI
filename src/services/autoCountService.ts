import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";

type AutoCountRequestConfig = AxiosRequestConfig & {
  skipGlobalLoader?: boolean;
};

/** Rectangle in the backend's page space (pdf.js viewport at scale 2). */
export type AutoCountRoi = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** One match box in backend page space; the backend may send w/h or width/height. */
export type AutoCountMatch = {
  /** Stable id from /auto_count or /auto_count/matches, needed to remove it. */
  id?: string | number;
  x: number;
  y: number;
  w?: number;
  h?: number;
  width?: number;
  height?: number;
  score?: number;
  confidence?: number;
};

export type AutoCountResponse = {
  mode?: string;
  total_found?: number;
  matches?: AutoCountMatch[];
};

/**
 * The auto-count backend reads files under `extract_zip_output/` (the unzipped
 * tree), not the viewer's `pdfs/` prefix.
 */
export function toAutoCountApiFilePath(path: string): string {
  const t = path.trim();
  return t.startsWith("pdfs/") ? `extract_zip_output/${t.slice(5)}` : t;
}

const config: AutoCountRequestConfig = { skipGlobalLoader: true };

/** POST /auto_count — find every symbol like the one inside `roi`. */
export async function postAutoCount(payload: {
  job_id: string;
  file_path: string;
  roi: AutoCountRoi;
  rotation_invariant: boolean;
  confidence: number;
}): Promise<AutoCountResponse> {
  const { data } = await autoCountClient.post<AutoCountResponse>(
    "/auto_count",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      roi: payload.roi,
      rotation_invariant: Boolean(payload.rotation_invariant),
      confidence: payload.confidence,
    },
    config,
  );
  // An empty reply is a failed analysis, like the live app.
  if (data == null) throw new Error("Empty reply");
  return data;
}

/** POST /auto_count/add — a symbol the detector missed, boxed by hand. */
export async function postAutoCountAdd(payload: {
  job_id: string;
  file_path: string;
  item: AutoCountRoi;
}): Promise<unknown> {
  const { x, y, width, height } = payload.item;
  const { data } = await autoCountClient.post(
    "/auto_count/add",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item: { x, y, w: width, h: height },
    },
    config,
  );
  return data;
}

/** POST /auto_count/remove — drop one match by its id. */
export async function postAutoCountRemove(payload: {
  job_id: string;
  file_path: string;
  item_id: string;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/auto_count/remove",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item_id: payload.item_id,
    },
    config,
  );
  return data;
}

/** Accepts `[...]`, `{ matches: [...] }` or `{ data: [...] }`. */
export function matchRows(raw: unknown): AutoCountMatch[] {
  if (Array.isArray(raw)) return raw as AutoCountMatch[];
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const m = o.matches ?? o.data;
    if (Array.isArray(m)) return m as AutoCountMatch[];
  }
  return [];
}

/** GET /auto_count/matches — the current matches after an add or remove. */
export async function getAutoCountMatches(params: {
  job_id: string;
  file_path: string;
}): Promise<AutoCountMatch[]> {
  const { data } = await autoCountClient.get<unknown>("/auto_count/matches", {
    ...config,
    params: {
      job_id: params.job_id,
      file_path: toAutoCountApiFilePath(params.file_path),
    },
  });
  return matchRows(data);
}
