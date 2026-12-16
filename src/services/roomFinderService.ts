import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";
import {
  toAutoCountApiFilePath,
  type AutoCountRoi,
} from "@/services/autoCountService";

const config: AxiosRequestConfig & { skipGlobalLoader?: boolean } = {
  skipGlobalLoader: true,
};

/** Metres per backend unit sent with /analyze_rooms and used for drawn rooms (live app value). */
export const ROOM_PIXEL_TO_M = 0.01;

type Point = { x: number; y: number };

/** `/analyze_rooms` and `/analyze_rooms/rooms` JSON; the room list's key varies. */
export type RoomFinderResponse = {
  success?: boolean;
  mode?: string;
  total_area_m2?: number;
  total_rooms?: number;
  rooms?: unknown[];
  dimensions?: unknown[];
  [key: string]: unknown;
};

function asResponse(data: unknown): RoomFinderResponse {
  if (Array.isArray(data)) return { rooms: data };
  return data && typeof data === "object"
    ? (data as RoomFinderResponse)
    : { rooms: [] };
}

/** POST /analyze_rooms — find the rooms inside `roi`. */
export async function postAnalyzeRooms(payload: {
  job_id: string;
  file_path: string;
  roi: AutoCountRoi;
  confidence: number;
}): Promise<RoomFinderResponse> {
  const { data } = await autoCountClient.post<unknown>(
    "/analyze_rooms",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      roi: payload.roi,
      pixel_to_meter: ROOM_PIXEL_TO_M,
      confidence: payload.confidence,
    },
    config,
  );
  // An empty reply is a failed analysis, like the live app.
  if (data == null) throw new Error("Empty reply");
  return asResponse(data);
}

/** POST /analyze_rooms/add — a room drawn by hand as a box. */
export async function postAnalyzeRoomsAdd(payload: {
  job_id: string;
  file_path: string;
  item: { polygon: Point[]; center: Point; area_m2: number };
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_rooms/add",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item: payload.item,
    },
    config,
  );
  return data;
}

/** POST /analyze_rooms/remove — drop one room by its id. */
export async function postAnalyzeRoomsRemove(payload: {
  job_id: string;
  file_path: string;
  item_id: string;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/analyze_rooms/remove",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item_id: payload.item_id,
    },
    config,
  );
  return data;
}

/** GET /analyze_rooms/rooms — the current rooms after an add or remove. */
export async function getAnalyzeRoomsRooms(params: {
  job_id: string;
  file_path: string;
}): Promise<RoomFinderResponse> {
  const { data } = await autoCountClient.get<unknown>("/analyze_rooms/rooms", {
    ...config,
    params: {
      job_id: params.job_id,
      file_path: toAutoCountApiFilePath(params.file_path),
    },
  });
  return asResponse(data);
}
