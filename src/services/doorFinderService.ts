import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";
import {
  matchRows,
  toAutoCountApiFilePath,
  type AutoCountMatch,
  type AutoCountResponse,
  type AutoCountRoi,
} from "@/services/autoCountService";

const config: AxiosRequestConfig & { skipGlobalLoader?: boolean } = {
  skipGlobalLoader: true,
};

/** POST /analyze_doors — find the doors inside `roi`. */
export async function postAnalyzeDoors(payload: {
  job_id: string;
  file_path: string;
  roi: AutoCountRoi;
  confidence: number;
}): Promise<AutoCountResponse> {
  const { data } = await autoCountClient.post<AutoCountResponse>(
    "/analyze_doors",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      roi: payload.roi,
      confidence: payload.confidence,
      labels: ["door"],
    },
    config,
  );
  // An empty reply is a failed analysis, like the live app.
  if (data == null) throw new Error("Empty reply");
  return data;
}

/** POST /analyze_doors/add — a door the finder missed, boxed by hand. */
export async function postAnalyzeDoorsAdd(payload: {
  job_id: string;
  file_path: string;
  item: AutoCountRoi;
}): Promise<unknown> {
  const { x, y, width, height } = payload.item;
  const { data } = await autoCountClient.post(
    "/analyze_doors/add",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item: { x, y, w: width, h: height, label: "door" },
    },
    config,
  );
  return data;
}

/** POST /analyze_doors/remove — drop one door by its id. */
export async function postAnalyzeDoorsRemove(payload: {
  job_id: string;
  file_path: string;
  item_id: string;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_doors/remove",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item_id: payload.item_id,
    },
    config,
  );
  return data;
}

/** GET /analyze_doors/matches — the current doors after an add or remove. */
export async function getAnalyzeDoorsMatches(params: {
  job_id: string;
  file_path: string;
}): Promise<AutoCountMatch[]> {
  const { data } = await autoCountClient.get<unknown>(
    "/analyze_doors/matches",
    {
      ...config,
      params: {
        job_id: params.job_id,
        file_path: toAutoCountApiFilePath(params.file_path),
      },
    },
  );
  return matchRows(data);
}
