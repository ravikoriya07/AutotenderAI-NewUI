import type { AxiosRequestConfig } from "axios";
import { autoCountClient } from "@/lib/autoCountClient";
import {
  matchRows,
  toAutoCountApiFilePath,
  type AutoCountMatch,
  type AutoCountRoi,
} from "@/services/autoCountService";

const config: AxiosRequestConfig & { skipGlobalLoader?: boolean } = {
  skipGlobalLoader: true,
};

/** POST /search_text — find a text label anywhere in the drawing. */
export async function postSearchText(payload: {
  job_id: string;
  file_path: string;
  search_term: string;
  case_sensitive: boolean;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/search_text",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      search_term: payload.search_term.trim(),
      case_sensitive: Boolean(payload.case_sensitive),
    },
    config,
  );
  return data;
}

/** POST /search_text/add — a highlight the search missed, boxed by hand. */
export async function postSearchTextAdd(payload: {
  job_id: string;
  file_path: string;
  item: AutoCountRoi;
  text?: string;
}): Promise<unknown> {
  const { x, y, width, height } = payload.item;
  const text = payload.text?.trim();
  const { data } = await autoCountClient.post(
    "/search_text/add",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item: { x, y, w: width, h: height, ...(text ? { text } : {}) },
    },
    config,
  );
  return data;
}

/** POST /search_text/remove — drop one highlight by its id. */
export async function postSearchTextRemove(payload: {
  job_id: string;
  file_path: string;
  item_id: string;
}): Promise<unknown> {
  const { data } = await autoCountClient.post(
    "/search_text/remove",
    {
      job_id: payload.job_id,
      file_path: toAutoCountApiFilePath(payload.file_path),
      item_id: payload.item_id,
    },
    config,
  );
  return data;
}

/** GET /search_text/matches — the current highlights. */
export async function getSearchTextMatches(params: {
  job_id: string;
  file_path: string;
}): Promise<AutoCountMatch[]> {
  const { data } = await autoCountClient.get<unknown>("/search_text/matches", {
    ...config,
    params: {
      job_id: params.job_id,
      file_path: toAutoCountApiFilePath(params.file_path),
    },
  });
  return matchRows(data);
}
