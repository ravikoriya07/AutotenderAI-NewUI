import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";
import {
  toAutoCountApiFilePath,
  type AutoCountRoi,
} from "@/services/autoCountService";

const config: AxiosRequestConfig & { skipGlobalLoader?: boolean } = {
  skipGlobalLoader: true,
};

/** Metres per backend unit sent with /analyze_walls and used for drawn lines (live app value). */
export const WALL_PIXEL_TO_M = 0.01;

/** `/analyze_walls` and `/analyze_walls/segments` JSON; the segment list's key varies. */
export type WallFinderResponse = {
  success?: boolean;
  mode?: string;
  total_length_m?: number;
  total_walls?: number;
  segments?: unknown[];
  dimensions?: unknown[];
  wall_segments?: unknown[];
  walls?: unknown[];
  [key: string]: unknown;
};

type Point = { x: number; y: number };

function asResponse(data: unknown): WallFinderResponse {
  if (Array.isArray(data)) return { segments: data };
  return data && typeof data === "object"
    ? (data as WallFinderResponse)
    : { segments: [] };
}

/** POST /analyze_walls — find the walls inside `roi`. */
export async function postAnalyzeWalls(payload: {
  job_id: string;
  file_path: string;
  roi: AutoCountRoi;
  confidence: number;
}): Promise<WallFinderResponse> {
  const { data } = await autoCountClient.post<unknown>(
    "/analyze_walls",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      roi: payload.roi,
      pixel_to_meter: WALL_PIXEL_TO_M,
      confidence: payload.confidence,
    },
    config,
  );
  // An empty reply is a failed analysis, like the live app.
  if (data == null) throw new Error("Empty reply");
  return asResponse(data);
}

/** POST /analyze_walls/add — a wall line drawn by hand. */
export async function postAnalyzeWallsAdd(payload: {
  job_id: string;
  file_path: string;
  item: { start: Point; end: Point; length_m: number };
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_walls/add",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item: payload.item,
    },
    config,
  );
  return data;
}

/** POST /analyze_walls/remove — drop one wall segment by its id. */
export async function postAnalyzeWallsRemove(payload: {
  job_id: string;
  file_path: string;
  item_id: string;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_walls/remove",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item_id: payload.item_id,
    },
    config,
  );
  return data;
}

/** GET /analyze_walls/segments — the current walls after an add or remove. */
export async function getAnalyzeWallsSegments(params: {
  job_id: string;
  file_path: string;
}): Promise<WallFinderResponse> {
  const { data } = await autoCountClient.get<unknown>(
    "/analyze_walls/segments",
    {
      ...config,
      params: {
        job_id: params.job_id,
        file_path: toAutoCountApiFilePath(params.file_path),
      },
    },
  );
  return asResponse(data);
}
