import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/apiClient";

type SowRequestConfig = AxiosRequestConfig & { skipGlobalLoader?: boolean };

export type SowFile = { fileName: string; filePath: string };

export type SowProjectFiles = {
  files: SowFile[];
  projectName: string;
  client: string;
};

export type SowSupportingDocuments = {
  specifications: SowFile[];
  drawings: SowFile[];
};

function record(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toFiles(raw: unknown): SowFile[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const row = record(item);
    const fileName = text(row.file_name);
    return fileName ? [{ fileName, filePath: text(row.file_path) }] : [];
  });
}

function jobPath(base: string, jobId: string): string {
  const id = jobId.trim();
  if (!id) throw new Error("Invalid job id.");
  return `${base}/${encodeURIComponent(id)}`;
}

/** Schedules already in the project, with its name and client. GET /sow/find/:job_id */
export async function fetchSowProjectFiles(
  jobId: string,
  signal?: AbortSignal,
): Promise<SowProjectFiles> {
  const config: SowRequestConfig = { skipGlobalLoader: true, signal };
  const { data } = await apiClient.get<unknown>(
    jobPath("/sow/find", jobId),
    config,
  );
  const body = record(data);
  return {
    files: body.status === "success" ? toFiles(body.found_files) : [],
    projectName: text(body.project_name),
    client: text(body.client),
  };
}

/** Specifications and drawings already in the project. GET /sow/supporting-documents/:job_id */
export async function fetchSowSupportingDocuments(
  jobId: string,
  signal?: AbortSignal,
): Promise<SowSupportingDocuments> {
  const config: SowRequestConfig = { skipGlobalLoader: true, signal };
  const { data } = await apiClient.get<unknown>(
    jobPath("/sow/supporting-documents", jobId),
    config,
  );
  const body = record(data);
  if (typeof body.status === "string" && body.status !== "success")
    throw new Error("Could not load specifications and drawings.");
  return {
    specifications: toFiles(body.specifications),
    drawings: toFiles(body.drawings),
  };
}
