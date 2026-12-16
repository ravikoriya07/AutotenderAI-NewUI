import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";
import { toAutoCountApiFilePath } from "@/services/autoCountService";

const config: AxiosRequestConfig & { skipGlobalLoader?: boolean } = {
  skipGlobalLoader: true,
};

/** Metres per backend unit sent with /extract_floor (live app value). */
export const FLOOR_PIXEL_TO_M = 0.01;

type Point = { x: number; y: number };

/** `/extract_floor` JSON; the room outline's key and point form vary. */
export type ExtractFloorResponse = {
  success?: boolean;
  error?: string;
  new_area?: number;
  total_area?: number;
  room_count?: number;
  /** Usually `[[x, y], …]`, in page units or the backend's 2× analysis raster. */
  new_polygon?: unknown;
  /** Older backends: `{ x, y }[]`. */
  polygon?: unknown;
  current_polygon?: unknown;
  [key: string]: unknown;
};

/** POST /extract_floor — trace the room around `seed` and measure it. */
export async function postExtractFloor(payload: {
  job_id: string;
  file_path: string;
  seed: Point;
}): Promise<ExtractFloorResponse> {
  const { data } = await autoCountClient.post<ExtractFloorResponse>(
    "/extract_floor",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      seed: payload.seed,
      pixel_to_meter: FLOOR_PIXEL_TO_M,
    },
    config,
  );
  // An empty reply is a failed analysis, like the live app.
  if (data == null) throw new Error("Empty reply");
  return typeof data === "object" ? data : {};
}
