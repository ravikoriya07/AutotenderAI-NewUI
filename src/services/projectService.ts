import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/apiClient";

type ProjectRequestConfig = AxiosRequestConfig & {
  skipGlobalLoader?: boolean;
};

export type ProjectListStatus =
  "New" | "In progress" | "Awaiting outcome" | "Completed";
export type ProjectListPriority = "Urgent" | "High" | "Medium" | "Low";

export type ProjectListItem = {
  id: string;
  title: string;
  client: string | null;
  value: number | null;
  submissionDate: string | null;
  status: ProjectListStatus;
  priority: ProjectListPriority;
  membersCount: number;
  outcome: "Won" | "Lost" | null;
};

export type ProjectListPage = {
  projects: ProjectListItem[];
  currentPage: number;
  totalPages: number;
};

export type ProjectListParams = {
  page: number;
  limit: number;
  /** "active" = every status except Completed. */
  status?: "active" | ProjectListStatus;
  outcome?: "Won" | "Lost";
};

// The backend is moving to these values; older values are mapped until it has.
function toStatus(raw: unknown): ProjectListStatus {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (value === "in progress") return "In progress";
  if (value === "awaiting outcome") return "Awaiting outcome";
  if (value === "completed") return "Completed";
  return "New";
}

function toPriority(raw: unknown): ProjectListPriority {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (value === "urgent") return "Urgent";
  if (value === "high") return "High";
  if (value === "low") return "Low";
  return "Medium";
}

function toOutcome(raw: unknown): ProjectListItem["outcome"] {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (value === "won") return "Won";
  if (value === "lost") return "Lost";
  return null;
}

function toText(raw: unknown): string | null {
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function normalizeProject(raw: unknown): ProjectListItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = toText(row.job_id);
  if (!id) return null;
  const value = Number(row.value);
  const members = Number(row.members_count);
  const date = toText(row.submission_date);
  return {
    id,
    title: toText(row.opportunity) ?? "Untitled project",
    client: toText(row.client),
    value: row.value != null && Number.isFinite(value) ? value : null,
    submissionDate: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    status: toStatus(row.status),
    priority: toPriority(row.priority),
    membersCount: Number.isInteger(members) && members > 0 ? members : 0,
    outcome: toOutcome(row.outcome),
  };
}

export async function listProjectPage(
  params: ProjectListParams,
  signal?: AbortSignal,
): Promise<ProjectListPage> {
  const config: ProjectRequestConfig = {
    params,
    skipGlobalLoader: true,
    ...(signal ? { signal } : {}),
  };
  const { data } = await apiClient.get<unknown>("/projects/list", config);
  const body =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const projects = Array.isArray(body.projects)
    ? body.projects
        .map(normalizeProject)
        .filter((item): item is ProjectListItem => item !== null)
    : [];
  const pagination =
    body.pagination && typeof body.pagination === "object"
      ? (body.pagination as Record<string, unknown>)
      : {};
  const currentPage = Number(pagination.current_page);
  const totalPages = Number(pagination.total_pages);
  return {
    projects,
    currentPage: Number.isInteger(currentPage) ? currentPage : params.page,
    totalPages: Number.isInteger(totalPages) ? totalPages : params.page,
  };
}
