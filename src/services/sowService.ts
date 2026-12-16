import axios, { type AxiosRequestConfig } from "axios";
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

export type SowMatch = "high" | "medium" | "low" | "";

export type SowTradeItem = {
  ref: string;
  desc: string;
  qty: string;
  unit: string;
  section: string;
  overarchingTrade: string;
  match: SowMatch;
  itemKey: string;
  tradeId: string;
  sourceSheet: string;
  note: string;
};

export type SowTrade = {
  id: string;
  label: string;
  nbs: string[];
  section: string;
  lineCount: number;
  items: SowTradeItem[];
  /** Names offered in the Full Schedule overarching dropdown. */
  overarchingTrades: string[];
  unallocated: boolean;
  /** Id used to download this pricing document. */
  excelTradeId: string;
};

export type SowScheduleItem = {
  ref: string;
  itemKey: string;
  sourceSheet: string;
  desc: string;
  qty: string;
  unit: string;
  section: string;
  tradeId: string;
  tradeLabel: string;
  overarchingTrade: string;
  match: SowMatch;
  /** Shared-items card id when the row is ticked "Shared". */
  sharedItemId: string | null;
};

export type SowSheet = { name: string; items: SowScheduleItem[] };

export type SowSharedTrade = {
  tradeId: string;
  trade: string;
  nbs: string;
  lead: boolean;
  scope: string;
  note: string;
};

export type SowSharedItem = {
  id: string;
  itemKey: string;
  ref: string;
  desc: string;
  displayName: string;
  overarchingTrade: string;
  version: number;
  trades: SowSharedTrade[];
};

export type SowSplit = {
  /** Catalogue trades, used by the Full Schedule trade dropdown. */
  trades: SowTrade[];
  /** Trade Documents tab, grouped by overarching name. */
  pricingDocuments: SowTrade[];
  sheets: SowSheet[];
  sharedItems: SowSharedItem[];
  /** Raw revision diff, read by the Revision Diff tab. */
  revisionDiff: unknown;
};

function pick(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) if (row[key] != null) return row[key];
  return undefined;
}

function cell(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function flag(value: unknown): boolean | null {
  const v = String(value).toLowerCase();
  if (value === true || v === "true") return true;
  if (value === false || value === 0 || v === "false") return false;
  return null;
}

export function toMatch(value: unknown): SowMatch {
  const key = cell(value).toLowerCase();
  return key === "high" || key === "medium" || key === "low" ? key : "";
}

function toTradeItem(raw: unknown): SowTradeItem {
  const row = record(raw);
  return {
    ref: cell(row.ref),
    desc: cell(row.desc),
    qty: cell(row.qty),
    unit: cell(row.unit),
    section: cell(row.section),
    overarchingTrade: cell(pick(row, "overarching_trade", "overarchingTrade")),
    match: toMatch(pick(row, "match_confidence", "matchConfidence")),
    itemKey: cell(pick(row, "item_key", "itemKey")),
    tradeId: cell(pick(row, "tradeId", "trade_id")),
    sourceSheet: cell(row.source_sheet),
    note: cell(row.note),
  };
}

function toTrade(raw: unknown): SowTrade | null {
  if (!raw || typeof raw !== "object") return null;
  const row = record(raw);
  const items = Array.isArray(row.items) ? row.items.map(toTradeItem) : [];
  const codes =
    Array.isArray(row.nbs) && row.nbs.length
      ? row.nbs
      : Array.isArray(row.code) && row.code.length
        ? row.code
        : typeof row.code === "string" && row.code
          ? [row.code]
          : [];
  const names: string[] = [];
  const overarching = pick(row, "overarching_trades", "overarchingTrades");
  if (Array.isArray(overarching))
    for (const name of overarching) {
      const value = cell(name);
      if (value && !names.includes(value)) names.push(value);
    }
  const id = cell(row.id);
  const label = cell(row.label) || cell(row.trade_name) || id || "Trade";
  const count = Number(row.lineCount);
  return {
    id,
    label,
    nbs: codes.map(cell).filter(Boolean),
    section: cell(row.section) || cell(row.label),
    lineCount:
      row.lineCount != null && Number.isFinite(count) ? count : items.length,
    items,
    overarchingTrades: names,
    unallocated: id === "unallocated" || Boolean(row.unallocated),
    excelTradeId: id,
  };
}

const catalogueLabel = /^[A-Z]{1,4}\d{0,4}\s*[—–-]/;

/** The id the backend expects when downloading one pricing document. */
function pricingExcelTradeId(
  row: Record<string, unknown>,
  doc: SowTrade,
): string {
  const downloadId = cell(pick(row, "download_id", "downloadId"));
  if (downloadId) return downloadId;
  if (doc.id.startsWith("overarching:")) return doc.id;
  const rawTrade = cell(pick(row, "trade_id", "tradeId"));
  if (rawTrade.startsWith("overarching:")) return rawTrade;
  const name = cell(
    pick(row, "overarching", "overarching_trade", "overarchingTrade"),
  );
  if (name && name.toUpperCase() !== "N/A") return "overarching:" + name;
  if (
    doc.label &&
    !catalogueLabel.test(doc.label) &&
    doc.id !== "unallocated" &&
    doc.id !== "general"
  )
    return "overarching:" + doc.label;
  return doc.id;
}

function toPricingDocument(raw: unknown): SowTrade | null {
  const doc = toTrade(raw);
  if (!doc) return null;
  const row = record(raw);
  if (!doc.id) {
    const label = cell(row.label) || cell(row.name);
    if (!label) return null;
    doc.id = "overarching:" + label;
    doc.label = label;
  }
  doc.excelTradeId = pricingExcelTradeId(row, doc);
  return doc;
}

function toScheduleItem(
  raw: unknown,
  sheetName: string,
): SowScheduleItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = record(raw);
  const ref = cell(row.ref);
  if (!ref) return null;
  const sourceSheet =
    cell(pick(row, "source_sheet", "sourceSheet")) || sheetName;
  return {
    ref,
    itemKey:
      cell(pick(row, "item_key", "itemKey")) ||
      (sourceSheet || "Full Schedule") + "::" + ref,
    sourceSheet,
    desc: cell(row.desc),
    qty: cell(row.qty),
    unit: cell(row.unit),
    section: cell(row.section),
    tradeId: cell(row.tradeId),
    tradeLabel: cell(row.tradeLabel),
    overarchingTrade: cell(pick(row, "overarching_trade", "overarchingTrade")),
    match: toMatch(pick(row, "match_confidence", "matchConfidence")),
    sharedItemId: cell(pick(row, "shared_item_id", "sharedItemId")) || null,
  };
}

function toSheets(raw: unknown): SowSheet[] {
  const rows = (list: unknown, name: string) =>
    (Array.isArray(list) ? list : [])
      .map((item) => toScheduleItem(item, name))
      .filter((item): item is SowScheduleItem => item !== null);
  if (Array.isArray(raw)) {
    const items = rows(raw, "Full Schedule");
    return items.length ? [{ name: "Full Schedule", items }] : [];
  }
  return Object.entries(record(raw)).map(([name, list]) => ({
    name,
    items: rows(list, name),
  }));
}

function isActiveSharedItem(row: Record<string, unknown>): boolean {
  if (flag(row.removed_from_shared) === true) return false;
  const marked = flag(row.marked_shared);
  const shared = flag(row.is_shared);
  if (marked === true || shared === true) return true;
  return !(marked === false || shared === false);
}

function toSharedItem(raw: unknown): SowSharedItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = record(raw);
  if (!isActiveSharedItem(row)) return null;
  const ref = cell(row.ref);
  if (!ref) return null;
  const version = Number(row.version);
  return {
    id: cell(row.id),
    itemKey: cell(pick(row, "item_key", "itemKey")),
    ref,
    desc: cell(row.desc),
    displayName: cell(pick(row, "display_name", "displayName")),
    overarchingTrade: cell(pick(row, "overarching_trade", "overarchingTrade")),
    version: Number.isFinite(version) ? version : 0,
    trades: (Array.isArray(row.trades) ? row.trades : []).map((t) => {
      const trade = record(t);
      return {
        tradeId: cell(pick(trade, "trade_id", "tradeId")),
        trade: cell(trade.trade),
        nbs: cell(trade.nbs),
        lead: Boolean(trade.lead),
        scope: cell(trade.scope),
        note: cell(trade.note),
      };
    }),
  };
}

/** Finds the tabs object, which some responses nest under data/result/etc. */
function findTabs(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === "string") {
    try {
      return findTabs(JSON.parse(raw));
    } catch {
      return null;
    }
  }
  if (!raw || typeof raw !== "object") return null;
  const body = record(raw);
  if (body.tabs && typeof body.tabs === "object") return record(body.tabs);
  for (const key of ["data", "result", "split_result", "payload"]) {
    const nested = findTabs(body[key]);
    if (nested) return nested;
  }
  return Array.isArray(body.trade_documents) ? body : null;
}

/** Reads a split response into the screen's shape. null when it holds no trade documents. */
export function toSowSplit(raw: unknown): SowSplit | null {
  const tabs = findTabs(raw);
  if (!tabs) return null;
  const trades = (
    Array.isArray(tabs.trade_documents) ? tabs.trade_documents : []
  )
    .map(toTrade)
    .filter((t): t is SowTrade => t !== null && t.id !== "");
  const pricingDocuments = Array.isArray(tabs.pricing_documents)
    ? tabs.pricing_documents
        .map(toPricingDocument)
        .filter((t): t is SowTrade => t !== null)
    : trades.map((t) => ({ ...t, excelTradeId: t.id }));
  if (!trades.length && !pricingDocuments.length) return null;

  let sheets = toSheets(tabs.full_schedule);
  const sheetObject =
    tabs.full_schedule != null &&
    !Array.isArray(tabs.full_schedule) &&
    typeof tabs.full_schedule === "object" &&
    Object.keys(tabs.full_schedule).length > 0;
  if (!sheets.length && !sheetObject) {
    // Older responses only list items inside each trade.
    const items = trades.flatMap((t) =>
      t.items.flatMap((item) => {
        const row = toScheduleItem(
          {
            ref: item.ref,
            desc: item.desc,
            qty: item.qty,
            unit: item.unit,
            section: item.section || t.section || t.label,
            tradeId: t.id,
            tradeLabel: t.label,
            overarching_trade: item.overarchingTrade,
            match_confidence: item.match,
            item_key: item.itemKey,
          },
          "Full Schedule",
        );
        return row ? [row] : [];
      }),
    );
    if (items.length) sheets = [{ name: "Full Schedule", items }];
  }

  return {
    trades,
    pricingDocuments,
    sheets,
    sharedItems: (Array.isArray(tabs.shared_items) ? tabs.shared_items : [])
      .map(toSharedItem)
      .filter((item): item is SowSharedItem => item !== null),
    revisionDiff: tabs.revision_diff ?? null,
  };
}

/** The project's saved trade split, or null when there is none. GET /sow/split/:job_id */
export async function fetchSavedSowSplit(
  jobId: string,
  signal?: AbortSignal,
): Promise<SowSplit | null> {
  const config: SowRequestConfig = {
    skipGlobalLoader: true,
    signal,
    // The reload right after Apply must not get a cached listing.
    params: { _ts: Date.now() },
    validateStatus: (status) => status === 200 || status === 404,
  };
  const { data, status } = await apiClient.get<unknown>(
    jobPath("/sow/split", jobId),
    config,
  );
  return status === 404 || data == null ? null : toSowSplit(data);
}

/** Turns a failed request into the message the backend sent, like the old screen. */
export function sowErrorMessage(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err))
    return err instanceof Error ? err.message : fallback;
  const data = err.response?.data;
  if (typeof data === "string")
    return data.trim() ? data.slice(0, 500) : fallback;
  const body = record(data);
  for (const key of ["message", "error", "detail"]) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  if (Array.isArray(body.detail)) {
    const parts = body.detail
      .map((d) => (typeof d === "string" ? d : cell(record(d).msg)))
      .filter(Boolean);
    if (parts.length) return parts.join("; ");
  }
  return err.response ? `${fallback} (${err.response.status})` : fallback;
}

export const sowScheduleFile = /\.(pdf|xlsx|xls|xlsm|docx)$/i;
export const sowScheduleAccept = ".pdf,.xlsx,.xls,.xlsm,.docx";

/** The schedule to split: a file already in the project, or one uploaded now. */
export type SowSource =
  | { type: "existing"; filePath: string; label: string }
  | { type: "upload"; file: File; label: string };

export type SowSheetOption = { name: string; index: number; hidden: boolean };

const multipart: SowRequestConfig = {
  skipGlobalLoader: true,
  // Without this axios turns the form into JSON; the browser sets the boundary.
  headers: { "Content-Type": "multipart/form-data" },
};

/** The workbook's sheets, for the sheet picker. POST /sow/sheets */
export async function fetchSowSheets(
  jobId: string,
  source: SowSource,
  signal?: AbortSignal,
): Promise<SowSheetOption[]> {
  const form = new FormData();
  form.append("type", source.type);
  if (source.type === "upload") {
    form.append("file", source.file);
    if (jobId.trim()) form.append("job_id", jobId.trim());
  } else {
    if (!source.filePath) throw new Error("Selected EMS file path is missing.");
    form.append("job_id", jobId.trim());
    form.append("file_path", source.filePath);
  }
  let data: unknown;
  try {
    ({ data } = await apiClient.post<unknown>("/sow/sheets", form, {
      ...multipart,
      signal,
    }));
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error(sowErrorMessage(err, "Could not load sheets"));
  }
  const body = record(data);
  if (
    typeof body.status === "string" &&
    body.status &&
    body.status !== "success"
  )
    throw new Error("Could not load sheets.");
  return (Array.isArray(body.sheets) ? body.sheets : []).flatMap((raw, i) => {
    if (!raw || typeof raw !== "object") return [];
    const row = record(raw);
    const index = Number(row.index);
    const at =
      row.index != null && cell(row.index) !== "" && Number.isFinite(index)
        ? index
        : i;
    return [
      {
        name: cell(row.name) || `Sheet ${at}`,
        index: at,
        hidden: row.hidden === true,
      },
    ];
  });
}

export type SowSplitMethod = "ai" | "nbs" | "headings";

export const sowSplitMethods: { value: SowSplitMethod; label: string }[] = [
  { value: "ai", label: "AI — NBS codes + section headings (recommended)" },
  { value: "nbs", label: "NBS codes only" },
  { value: "headings", label: "Section headings only" },
];

export type SowSplitRequest = {
  source: SowSource;
  method: SowSplitMethod;
  inclPrelims: boolean;
  inclBwic: boolean;
  sheetIndexes: number[];
  specifications: File[];
  drawings: File[];
  /** Revised schedule (.xlsx) to compare in the same run, as the old screen sent it. */
  revisedFile?: File;
};

/** Runs the AI trade split. POST /sow/split/:job_id */
export async function submitSowSplit(
  jobId: string,
  request: SowSplitRequest,
  signal?: AbortSignal,
): Promise<SowSplit> {
  const sheets = request.sheetIndexes.filter(
    (i) => Number.isInteger(i) && i >= 0,
  );
  if (!sheets.length) throw new Error("Select at least one sheet.");
  const form = new FormData();
  form.append("type", request.source.type);
  form.append("method", request.method);
  form.append("inclPrelims", String(request.inclPrelims));
  form.append("inclBwic", String(request.inclBwic));
  form.append("sheet_indexes", JSON.stringify(sheets));
  if (request.source.type === "existing") {
    if (!request.source.filePath)
      throw new Error("Selected EMS file path is missing.");
    form.append("file_path", request.source.filePath);
  } else {
    if (!sowScheduleFile.test(request.source.file.name))
      throw new Error(
        "Only PDF, Excel and Word files (.pdf, .xlsx, .xls, .docx) are allowed for the schedule of works.",
      );
    form.append("file", request.source.file);
  }
  for (const file of request.specifications)
    form.append("specifications", file);
  for (const file of request.drawings) form.append("drawings", file);
  if (request.revisedFile) form.append("revised_file", request.revisedFile);
  let data: unknown;
  try {
    ({ data } = await apiClient.post<unknown>(
      jobPath("/sow/split", jobId),
      form,
      {
        ...multipart,
        signal,
      },
    ));
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error(sowErrorMessage(err, "Trade split failed"));
  }
  const status = record(data).status;
  if (typeof status === "string" && status && status !== "success")
    throw new Error("Trade split did not complete successfully.");
  const split = toSowSplit(data);
  if (!split)
    throw new Error(
      "Trade split response did not include any trade documents.",
    );
  return split;
}

/** item_key -> new value. */
export type SowAllocationChanges = Record<string, string>;

export type SowAllocationsRequest = {
  changes?: SowAllocationChanges;
  overarching_changes?: SowAllocationChanges;
  /** item_key -> true to tick a row "Shared", false to untick it. */
  shared_changes?: Record<string, boolean>;
};

export type SowAllocationsResult = {
  /** Split from the PATCH response, used when the reload fails. */
  split: SowSplit | null;
  /** False when the server ignored shared_changes (older backends). */
  sharedSaved: boolean;
  /** item_keys the server could not find. */
  notFound: string[];
};

/** Saves Full Schedule trade, overarching and Shared changes. PATCH /sow/allocations/:job_id */
export async function patchSowAllocations(
  jobId: string,
  request: SowAllocationsRequest,
  signal?: AbortSignal,
): Promise<SowAllocationsResult> {
  const body: SowAllocationsRequest = {};
  const changes = Object.entries(request.changes ?? {}).filter(([, v]) =>
    v.trim(),
  );
  const overarching = Object.entries(request.overarching_changes ?? {}).filter(
    ([, v]) => v.trim(),
  );
  const shared = Object.entries(request.shared_changes ?? {}).filter(([key]) =>
    key.trim(),
  );
  if (changes.length) body.changes = Object.fromEntries(changes);
  if (overarching.length)
    body.overarching_changes = Object.fromEntries(overarching);
  if (shared.length) body.shared_changes = Object.fromEntries(shared);
  if (!changes.length && !overarching.length && !shared.length)
    throw new Error("No allocation changes to apply.");
  let data: unknown;
  try {
    ({ data } = await apiClient.patch<unknown>(
      jobPath("/sow/allocations", jobId),
      body,
      { skipGlobalLoader: true, signal } as SowRequestConfig,
    ));
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error(
      sowErrorMessage(err, "Failed to apply allocation changes."),
    );
  }
  return {
    split: toSowSplit(data),
    sharedSaved:
      !body.shared_changes || Array.isArray(record(data).shared_changed),
    notFound: (Array.isArray(record(data).not_found)
      ? (record(data).not_found as unknown[])
      : []
    ).map(cell),
  };
}

export type SowDownloadType = "schedule" | "trade" | "all" | "shared";

const downloadNames: Record<Exclude<SowDownloadType, "trade">, string> = {
  all: "Trade_Pricing_Documents.zip",
  shared: "Shared_Items_Schedule.xlsx",
  schedule: "Full_Schedule.xlsx",
};

function tradeDownloadName(tradeId: string): string {
  const name = tradeId.replace(/^overarching:/i, "");
  return (
    (name
      .replace(/[^\w\s-]+/g, "")
      .trim()
      .replace(/\s+/g, "_") || "Trade") + "_Pricing.xlsx"
  );
}

/** Reads filename* or filename from Content-Disposition. */
function attachmentName(header: unknown): string | null {
  if (typeof header !== "string") return null;
  const star = /filename\*=\s*[^\s;]+''\s*([^;\r\n]+)/i.exec(header)?.[1];
  if (star) {
    const raw = star.trim().replace(/^["']|["']$/g, "");
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  const quoted = /filename="((?:[^"\\]|\\.)*)"/i.exec(header)?.[1];
  if (quoted) return quoted.replace(/\\"/g, '"');
  const plain = /filename=([^;\r\n]+)/i.exec(header)?.[1];
  return plain ? plain.trim().replace(/^["']|["']$/g, "") : null;
}

/** A JSON error the server sent in place of the file, or null. */
async function blobError(blob: unknown): Promise<string | null> {
  if (!(blob instanceof Blob) || !blob.size || blob.size > 65536) return null;
  try {
    const textBody = await blob.text();
    if (!blob.type.includes("json") && !textBody.startsWith("{")) return null;
    const body = record(JSON.parse(textBody));
    for (const key of ["message", "error", "detail"])
      if (typeof body[key] === "string" && text(body[key]))
        return text(body[key]);
  } catch {
    /* not JSON */
  }
  return null;
}

/** Downloads an export file and saves it in the browser. GET /sow/download/:job_id */
export async function downloadSowExport(
  jobId: string,
  type: SowDownloadType,
  tradeId?: string,
): Promise<void> {
  const trade = tradeId?.trim() ?? "";
  if (type === "trade" && !trade)
    throw new Error("A trade must be selected before downloading.");
  let response;
  try {
    response = await apiClient.get<Blob>(jobPath("/sow/download", jobId), {
      skipGlobalLoader: true,
      responseType: "blob",
      params: type === "trade" ? { type, trade_id: trade } : { type },
    } as SowRequestConfig);
  } catch (err) {
    const message = axios.isAxiosError(err)
      ? await blobError(err.response?.data)
      : null;
    throw new Error(message ?? sowErrorMessage(err, "Download failed"));
  }
  const blob = response.data;
  if (!blob.size) throw new Error("Download failed: file is empty.");
  const error = await blobError(blob);
  if (error) throw new Error(error);
  saveBlob(
    blob,
    attachmentName(response.headers["content-disposition"]) ??
      (type === "trade" ? tradeDownloadName(trade) : downloadNames[type]),
  );
}

/** Saves a downloaded file in the browser. */
function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Max size of the DCK Tender Workbook template. */
const workbookTemplateMaxBytes = 25 * 1024 * 1024;

const workbookTemplateTypes = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
  "application/zip",
  "",
]);

/** Checks the workbook template like the old screen. Returns an error message, or null. */
export async function validateSowWorkbookTemplate(
  file: File | undefined,
): Promise<string | null> {
  if (!(file instanceof File)) return "Template file is required.";
  const name = file.name.trim();
  if (!name) return "Template file name is missing.";
  const dot = name.lastIndexOf(".");
  if ((dot >= 0 ? name.slice(dot).toLowerCase() : "") !== ".xlsx")
    return "Template must be an Excel workbook (.xlsx).";
  if (file.size <= 0) return "Template file is empty.";
  if (file.size > workbookTemplateMaxBytes)
    return "Template file is too large (max 25 MB).";
  if (!workbookTemplateTypes.has((file.type || "").toLowerCase()))
    return "Template must be a valid .xlsx Excel file.";
  if (file.size < 4) return "Template file is not a valid .xlsx workbook.";
  try {
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    // An .xlsx file is a ZIP, which starts with "PK".
    if (head[0] !== 0x50 || head[1] !== 0x4b)
      return "Template file does not appear to be a valid .xlsx workbook.";
  } catch {
    return "Could not read the template file. Please try again.";
  }
  return null;
}

/** The workbook sections; every key is sent as-is in "include". */
export const sowWorkbookSections = [
  "wb-include-summary",
  "wb-include-sow",
  "wb-include-comps",
  "wb-include-psums",
  "wb-include-sc",
  "wb-include-links",
] as const;

export type SowWorkbookSection = (typeof sowWorkbookSections)[number];

/**
 * Builds the DCK Tender Workbook from the template and saves it.
 * POST /sow/workbook/:job_id. Leave include out to build every section.
 */
export async function submitSowWorkbook(
  jobId: string,
  request: { template?: File; include?: SowWorkbookSection[] },
): Promise<void> {
  if (!request.template)
    throw new Error(
      "Please upload a DCK Tender Workbook template (.xlsx) before creating the workbook.",
    );
  const invalid = await validateSowWorkbookTemplate(request.template);
  if (invalid) throw new Error(invalid);
  const form = new FormData();
  for (const key of request.include ?? []) form.append("include", key);
  form.append("template", request.template);
  let response;
  try {
    response = await apiClient.post<Blob>(
      jobPath("/sow/workbook", jobId),
      form,
      {
        ...multipart,
        responseType: "blob",
      } as SowRequestConfig,
    );
  } catch (err) {
    const message = axios.isAxiosError(err)
      ? await blobError(err.response?.data)
      : null;
    throw new Error(
      message ?? sowErrorMessage(err, "Workbook generation failed"),
    );
  }
  const blob = response.data;
  if (!blob.size) throw new Error("Workbook generation failed: file is empty.");
  const error = await blobError(blob);
  // A JSON body is an error even without a message, as before.
  if (error || blob.type.includes("json"))
    throw new Error(error ?? "Workbook generation failed");
  saveBlob(
    blob,
    attachmentName(response.headers["content-disposition"]) ??
      `DCK_Tender_Workbook_${jobId.trim()}.xlsx`,
  );
}

/** A failed request, with the HTTP status when there was one. */
export class SowRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export type SowSharedTradeUpdate = {
  trade_id: string;
  lead?: boolean;
  scope?: string;
  note?: string;
};

/**
 * Saves the trades that stay on a shared item. PATCH /sow/shared-items/:job_id/:item_id
 * Returns the saved item, or null when it is no longer shared.
 * A 409 means someone else changed it first.
 */
export async function patchSowSharedItem(
  jobId: string,
  itemId: string,
  request: { trades: SowSharedTradeUpdate[]; expected_version?: number },
): Promise<SowSharedItem | null> {
  const id = itemId.trim();
  if (!id) throw new Error("Invalid shared item.");
  let data: unknown;
  try {
    ({ data } = await apiClient.patch<unknown>(
      jobPath("/sow/shared-items", jobId) + "/" + encodeURIComponent(id),
      request,
      { skipGlobalLoader: true } as SowRequestConfig,
    ));
  } catch (err) {
    throw new SowRequestError(
      sowErrorMessage(err, "Could not update this shared item"),
      axios.isAxiosError(err) ? err.response?.status : undefined,
    );
  }
  return toSharedItem(record(data).shared_item);
}

export type SowRevisionKind = "new" | "amended" | "deleted" | "unchanged";

export type SowRevisionChange = {
  kind: SowRevisionKind | string;
  ref: string;
  tradeId: string;
  tradeLabel: string;
  section: string;
  changeNotes: string;
  changeTypeLabel: string;
  currentDesc: string | null;
  currentQty: string | null;
  currentUnit: string | null;
  revisedDesc: string | null;
  revisedQty: string | null;
  revisedUnit: string | null;
};

export type SowRevisionDiff = {
  revisionRef: string;
  revisionTitle: string;
  revisionDate: string;
  summary: Record<SowRevisionKind, number>;
  changes: SowRevisionChange[];
};

function revisionKind(value: unknown): string {
  const s = cell(value).toLowerCase();
  if (s === "new" || s === "added") return "new";
  if (s === "amended" || s === "modified" || s === "changed") return "amended";
  if (s === "deleted" || s === "removed") return "deleted";
  return s || "unchanged";
}

/** Text or null, keeping 0 and other values the old screen showed. */
function maybe(...values: unknown[]): string | null {
  for (const value of values) if (value != null) return String(value);
  return null;
}

/** Reads a revision_diff object, same fields and fallbacks as the old screen. */
export function toRevisionDiff(raw: unknown): SowRevisionDiff | null {
  if (!raw || typeof raw !== "object") return null;
  const diff = record(raw);
  const summary = record(diff.summary);
  const count = (a: string, b: string) => {
    const n = Number(summary[a] ?? summary[b] ?? 0);
    return Number.isFinite(n) ? n : 0;
  };
  const changes = (Array.isArray(diff.changes) ? diff.changes : []).map(
    (item): SowRevisionChange => {
      const c = record(item);
      const before = record(c.old_item);
      const after = record(c.new_item);
      return {
        kind: revisionKind(c.status ?? c.changeType),
        ref: cell(c.ref),
        tradeId: cell(pick(c, "trade_id", "tradeId")),
        tradeLabel: cell(pick(c, "trade", "trade_label", "tradeLabel")),
        section: cell(pick(c, "category", "section")),
        changeNotes: cell(pick(c, "change_summary", "changeNotes")),
        changeTypeLabel: cell(pick(c, "change_type", "changeTypeLabel")),
        currentDesc: maybe(before.desc, c.currentDesc),
        currentQty: maybe(before.qty, c.currentQty),
        currentUnit: cell(before.unit) || cell(c.currentUnit) || null,
        revisedDesc: maybe(after.desc, c.revisedDesc),
        revisedQty: maybe(after.qty, c.revisedQty),
        revisedUnit: cell(after.unit) || cell(c.revisedUnit) || null,
      };
    },
  );
  return {
    revisionRef: cell(pick(diff, "revision_ref", "revisionRef")),
    revisionTitle: cell(pick(diff, "revision_title", "revisionTitle", "title")),
    revisionDate: cell(pick(diff, "revision_date", "revisionDate")),
    summary: {
      new: count("new_items", "new"),
      amended: count("amended_items", "amended"),
      deleted: count("deleted_items", "deleted"),
      unchanged: count("unchanged_items", "unchanged"),
    },
    changes,
  };
}

const revisionErrors: Record<number, string> = {
  403: "You do not have access to this project.",
  404: "Run the AI Trade Split for this project first, then compare.",
  409: "This project was split before revision compare was available. Run the split again once, then compare.",
  422: "Upload a revised schedule file.",
  500: "The comparison failed. Please try again.",
};

/** Compares a revised schedule with the last split. POST /sow/revision/:job_id */
export async function submitSowRevision(
  jobId: string,
  revisedFile: File,
): Promise<SowRevisionDiff> {
  if (!/\.xlsx$/i.test(revisedFile.name))
    throw new Error("Only Excel (.xlsx) files can be compared.");
  const form = new FormData();
  form.append("revised_file", revisedFile);
  let data: unknown;
  try {
    ({ data } = await apiClient.post<unknown>(
      jobPath("/sow/revision", jobId),
      form,
      multipart,
    ));
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    if (status === 400)
      throw new Error(
        sowErrorMessage(err, "Please upload a valid .xlsx file."),
      );
    const message = sowErrorMessage(err, "Revision compare failed");
    throw new Error(
      (status && revisionErrors[status]) ||
        (message.startsWith("Revision compare failed")
          ? message + "."
          : message),
    );
  }
  const diff = toRevisionDiff(record(data).revision_diff);
  if (!diff) throw new Error("Revision compare did not return a result.");
  return diff;
}
