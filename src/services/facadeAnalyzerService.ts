import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";
import {
  toAutoCountApiFilePath,
  type AutoCountRoi,
} from "@/services/autoCountService";

const config: AxiosRequestConfig & { skipGlobalLoader?: boolean } = {
  skipGlobalLoader: true,
};

/** Metres per backend unit sent with /analyze_facade and used for drawn windows (live app value). */
export const FACADE_PIXEL_TO_M = 0.01;

/** One window from the backend, in page units (x, y, w|width, h|height). */
export type FacadeDimension = {
  id?: number | string;
  /** Stable id for /analyze_facade/remove when the API uses strings. */
  item_id?: string;
  label?: string;
  area_m2?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  width?: number;
  height?: number;
};

export type FacadeResponse = {
  success?: boolean;
  error?: string;
  facade_area?: number;
  net_area?: number;
  window_area?: number;
  window_count?: number;
  dimensions?: FacadeDimension[];
  [key: string]: unknown;
};

/** POST /analyze_facade — find the windows inside `roi`. */
export async function postAnalyzeFacade(payload: {
  job_id: string;
  file_path: string;
  roi: AutoCountRoi;
  confidence: number;
}): Promise<FacadeResponse> {
  const { data } = await autoCountClient.post<FacadeResponse>(
    "/analyze_facade",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      roi: payload.roi,
      pixel_to_meter: FACADE_PIXEL_TO_M,
      confidence: payload.confidence,
    },
    config,
  );
  // An empty reply is a failed analysis, like the live app.
  if (data == null) throw new Error("Empty reply");
  return typeof data === "object" ? data : {};
}

/** POST /analyze_facade/add — a window drawn by hand as a box. */
export async function postAnalyzeFacadeAdd(payload: {
  job_id: string;
  file_path: string;
  item: { x: number; y: number; w: number; h: number; area_m2: number };
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_facade/add",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item: payload.item,
    },
    config,
  );
  return data;
}

/** POST /analyze_facade/remove — drop one window by its id. */
export async function postAnalyzeFacadeRemove(payload: {
  job_id: string;
  file_path: string;
  item_id: string;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_facade/remove",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item_id: payload.item_id,
    },
    config,
  );
  return data;
}

/** GET /analyze_facade/dimensions — the current windows after an add or remove. */
export async function getAnalyzeFacadeDimensions(params: {
  job_id: string;
  file_path: string;
}): Promise<FacadeDimension[]> {
  const { data } = await autoCountClient.get<unknown>(
    "/analyze_facade/dimensions",
    {
      ...config,
      params: {
        job_id: params.job_id,
        file_path: toAutoCountApiFilePath(params.file_path),
      },
    },
  );
  if (Array.isArray(data)) return data as FacadeDimension[];
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    const d = o.dimensions ?? o.data;
    if (Array.isArray(d)) return d as FacadeDimension[];
  }
  return [];
}
