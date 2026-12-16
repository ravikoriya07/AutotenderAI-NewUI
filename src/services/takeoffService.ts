import axios, { type AxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/apiClient";

type TakeoffRequestConfig = AxiosRequestConfig & { skipGlobalLoader?: boolean };

/** One row of the Layers tree: the project's `drawing → pdfs` folder. */
export type DrawingNode = {
  id: string;
  label: string;
  kind: "folder" | "file";
  children: DrawingNode[];
  /** `pdfs/…` — the `?path=` value and, prefixed with `drawing/`, the view-file path. */
  path: string;
};

function record(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === "object"
    ? (raw as Record<string, unknown>)
    : null;
}

function nodeName(o: Record<string, unknown>): string {
  const n = o.name ?? o.label ?? o.filename ?? o.file_name ?? o.path ?? o.title;
  if (typeof n === "string" && n.length > 0) return n;
  if (typeof n === "number") return String(n);
  return "Unknown";
}

function hasSize(o: Record<string, unknown>): boolean {
  return [o.size, o.file_size, o.bytes].some(
    (v) => typeof v === "number" && Number.isFinite(v),
  );
}

// Same rules as the live app's tree reader: an explicit type wins, a node with
// a children array is a folder, otherwise a size or a file extension means a file.
function isFile(o: Record<string, unknown>, name: string): boolean {
  const type = String(o.type ?? o.kind ?? "").toLowerCase();
  if (type === "file" || type === "blob") return true;
  if (["folder", "directory", "dir", "tree"].includes(type)) return false;
  if (Array.isArray(o.children)) return false;
  if (hasSize(o)) return true;
  return o.children == null && /\.[a-z0-9]{1,8}$/i.test(name.trim());
}

function toNode(
  raw: unknown,
  parent: string,
  index: number,
): DrawingNode | null {
  if (typeof raw === "string") {
    const path = `${parent}/${raw}`;
    return {
      id: path + "#" + index,
      label: raw,
      kind: "file",
      children: [],
      path,
    };
  }
  const o = record(raw);
  if (!o) return null;
  const label = nodeName(o);
  const path = parent ? `${parent}/${label}` : label;
  if (isFile(o, label))
    return { id: path + "#" + index, label, kind: "file", children: [], path };
  const children = (Array.isArray(o.children) ? o.children : []).flatMap(
    (child, i) => toNode(child, path, i) ?? [],
  );
  return { id: path + "#" + index, label, kind: "folder", children, path };
}

function findDrawing(nodes: unknown[]): Record<string, unknown> | null {
  for (const item of nodes) {
    const o = record(item);
    if (!o) continue;
    if (o.name === "drawing") return o;
    if (Array.isArray(o.children)) {
      const found = findDrawing(o.children);
      if (found) return found;
    }
  }
  return null;
}

/**
 * GET /project-tree/{job_id} → only the `pdfs` folder under `drawing`, like the
 * live app's Quantity take-off. Empty when the project has no drawing PDFs.
 */
export async function fetchTakeoffDrawingTree(
  jobId: string,
  signal?: AbortSignal,
): Promise<DrawingNode[]> {
  const config: TakeoffRequestConfig = { skipGlobalLoader: true, signal };
  const { data } = await apiClient.get<unknown>(
    `/project-tree/${encodeURIComponent(jobId)}`,
    config,
  );
  const tree = record(data)?.tree;
  if (!Array.isArray(tree) || !tree.length) return [];
  const drawing = findDrawing(tree);
  const pdfs = Array.isArray(drawing?.children)
    ? drawing.children.find((c) => record(c)?.name === "pdfs")
    : null;
  const root = pdfs ? toNode(pdfs, "", 0) : null;
  return root ? [root] : [];
}

/** The tree's error text, read like the live app does. */
export function takeoffTreeErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data: unknown = err.response?.data;
    if (typeof data === "string" && data.trim()) return data.trim();
    const detail = record(data)?.detail;
    if (typeof detail === "string" && detail.trim()) return detail.trim();
    const first = Array.isArray(detail) ? record(detail[0]) : null;
    if (first && "msg" in first) return String(first.msg);
  }
  return "Could not load project tree.";
}

/** `pdfs/…` from the tree or URL → `drawing/pdfs/…` for GET /view-file. */
export function toViewFilePath(path: string): string {
  const p = path.trim().replace(/^\/+/, "");
  return !p || p.startsWith("drawing/") ? p : `drawing/${p}`;
}

/**
 * GET /view-file/{job_id}?file_path=…&view_original=true — the drawing PDF.
 * Null when the server sent nothing usable (empty body or a JSON error).
 */
export async function fetchTakeoffDrawing(
  jobId: string,
  path: string,
  signal?: AbortSignal,
): Promise<Blob | null> {
  const config: TakeoffRequestConfig = {
    skipGlobalLoader: true,
    responseType: "blob",
    headers: { Accept: "*/*" },
    params: { file_path: toViewFilePath(path), view_original: true },
    signal,
  };
  const res = await apiClient.get<Blob>(
    `/view-file/${encodeURIComponent(jobId)}`,
    config,
  );
  const blob = res.data instanceof Blob ? res.data : new Blob();
  if (!blob.size) return null;
  const type = String(res.headers["content-type"] ?? "").toLowerCase();
  if (
    type.includes("application/json") ||
    (blob.size < 65536 && (await blob.slice(0, 1).text()) === "{")
  )
    return null;
  return blob;
}
