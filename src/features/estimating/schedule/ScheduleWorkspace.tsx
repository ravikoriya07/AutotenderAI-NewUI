import { checkReferences, type ReviewReport } from "./compliance";
import {
  RevisionGroups,
  alignRevision,
  compareRows,
  revisionTable,
} from "./RevisionPanel";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Download,
  FileText,
  FolderOpen,
  Scissors,
  Layers,
  ClipboardList,
  GitCompare,
  FileSpreadsheet,
  Package,
  Search,
  Send,
  Upload,
  Check,
  TriangleAlert,
  ArrowUpRight,
} from "lucide-react";
import { aiAvailable, askAI } from "../../../shared/ai";
import { documentPath } from "../../../shared/tenderPack";
import { downloadReport } from "../../../shared/office";
import {
  makeEnquiries,
  readSchedule,
  readWork,
  saveSchedule,
  saveWork,
  sampleSchedule,
  type ScheduleRow,
} from "../work";
import { methods, parseSchedule, readText, type Method } from "./parse";
import { inPackage, packageTable, downloadPackages } from "./packages";
import { exportWorkbook, bookOptions } from "./workbook";
import { TradePreview } from "./TradePreview";
import { useSowProject } from "./useSowProject";
import { SupportingDocsDialog } from "./SupportingDocsDialog";
import { useSavedSplit } from "./useSavedSplit";
import { SplitProgress } from "./SplitProgress";
import { SplitResults } from "./SplitResults";
import { useWorkbookForm } from "./WorkbookView";
import { useSowSheets } from "./useSowSheets";
import { SheetPicker } from "./SheetPicker";
import {
  sowErrorMessage,
  sowScheduleAccept,
  sowScheduleFile,
  sowSplitMethods,
  submitSowSplit,
  type SowSource,
  type SowSplit,
  type SowSplitMethod,
} from "@/services/sowService";
import "./schedule.css";
const tabs = [
  "Full Schedule",
  "Trade Documents",
  "Shared Items",
  "Compliance Check",
  "Revision Diff",
  "Create Workbook",
] as const;
const path = (f: File) => documentPath(f);
const display = (f: File) => path(f).split(/[\\/]/).pop() || f.name;
function Step({
  number,
  title,
  children,
  open = false,
  hint,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
  open?: boolean;
  hint?: string;
}) {
  return (
    <details
      id={title === "Specification & Drawings" ? "sow-supporting" : undefined}
      className="sow-step"
      open={open}
    >
      <summary>
        <span className="sow-step-number">{number}</span>
        <span>{title}</span>
        {hint && <small>{hint}</small>}
        <ChevronDown size={14} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
const toTable = (rows: ScheduleRow[]) => [
  [
    "Ref",
    "Description",
    "Quantity",
    "Unit",
    "Trade",
    "Package",
    "Confidence",
    "Source",
  ],
  ...rows.map((r) => [
    r.sourceRef || r.ref,
    r.description,
    r.qty,
    r.unit,
    r.trade,
    r.package,
    r.confidence,
    r.source || "",
  ]),
];
export default function ScheduleWorkspace({
  id,
  title,
  client,
  back,
  openEnquiries,
}: {
  id: string;
  title: string;
  client: string;
  back: () => void;
  openEnquiries: () => void;
}) {
  const prefKey = "autotender-sow-context:" + id;
  const [prefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(prefKey) || "{}") || {};
    } catch {
      return {};
    }
  });
  const [template, setTemplate] = useState<File>();
  const [editing, setEditing] = useState("");
  const [base, setBase] = useState(() => {
    const r = readSchedule(id);
    return r.length ? r : id === "sample-0" ? sampleSchedule : [];
  });
  const [rows, setRows] = useState<ScheduleRow[]>(base),
    [tab, setTab] = useState<(typeof tabs)[number]>("Full Schedule");
  const sowProject = useSowProject(id);
  const saved = useSavedSplit(id);
  const projectFiles = sowProject.project?.files ?? [];
  const supporting = sowProject.supporting;
  const [source, setSource] = useState<File>(),
    [emsIndex, setEmsIndex] = useState(-1),
    [fileError, setFileError] = useState(""),
    [specs, setSpecs] = useState<File[]>([]),
    [drawings, setDrawings] = useState<File[]>([]),
    [uploadError, setUploadError] = useState("");
  const extra = [...specs, ...drawings];
  const emsFile = projectFiles[emsIndex];
  const emsPath = emsFile?.filePath,
    emsName = emsFile?.fileName;
  /** What Run trade split sends: an uploaded file wins over a project file, as before. */
  const splitSource = useMemo<SowSource | null>(
    () =>
      source
        ? { type: "upload", file: source, label: source.name }
        : emsName !== undefined
          ? { type: "existing", filePath: emsPath ?? "", label: emsName }
          : null,
    [source, emsPath, emsName],
  );
  const sheets = useSowSheets(id, splitSource);
  const [splitRun, setSplitRun] = useState<{
      label: string;
      finished: boolean;
    } | null>(null),
    [runError, setRunError] = useState(""),
    [splitOverride, setSplitOverride] = useState<SowSplit | null>(),
    [runCount, setRunCount] = useState(0);
  const split = splitOverride !== undefined ? splitOverride : saved.split;
  const runAbort = useRef<AbortController | null>(null);
  useEffect(() => () => runAbort.current?.abort(), []);
  const supportingCount =
    (supporting?.specifications.length ?? 0) +
    (supporting?.drawings.length ?? 0) +
    extra.length;
  const [docsDialog, setDocsDialog] = useState<
    "Specifications" | "Drawings" | null
  >(null);
  const [project, setProject] = useState<string>(prefs.project || title),
    [employer, setEmployer] = useState<string>(prefs.client || client),
    [splitMethod, setSplitMethod] = useState<SowSplitMethod>(
      sowSplitMethods.some((m) => m.value === prefs.splitMethod)
        ? prefs.splitMethod
        : "ai",
    ),
    [pre, setPre] = useState(prefs.pre !== false),
    [bw, setBw] = useState(prefs.bw !== false);
  const method: Method = methods[0];
  const [revision, setRevision] = useState<File>(),
    [revisionError, setRevisionError] = useState(""),
    [delta, setDelta] = useState<ReturnType<typeof compareRows> | null>(null);
  const [revisionRows, setRevisionRows] = useState<ScheduleRow[] | null>(null);
  // The Create Workbook template stays when the split runs again, like before.
  const workbook = useWorkbookForm(id);
  const [trade, setTrade] = useState(""),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [review, setReview] = useState(false);
  const [included, include] = useState<string[] | null>(null),
    [options, setOptions] = useState<string[]>([...bookOptions]);
  const [shared, setShared] = useState(() => readWork(id).shared),
    [approvedShared, setApprovedShared] = useState(shared);
  const [draftNotice, setDraftNotice] = useState("");
  const [busy, setBusy] = useState(false),
    [message, tell] = useState(""),
    [report, setReport] = useState<ReviewReport | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!workspace.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setCompact(entry.contentRect.width < 900),
    );
    observer.observe(workspace.current);
    return () => observer.disconnect();
  }, []);
  const hasResults = rows.length > 0 || Boolean(split);
  const ticket = useRef(0),
    checkVersion = useRef(0),
    revisionVersion = useRef(0);
  const loadedSchedule = useRef(JSON.stringify(readSchedule(id)));
  useEffect(() => {
    try {
      localStorage.setItem(
        prefKey,
        JSON.stringify({ project, client: employer, splitMethod, pre, bw }),
      );
    } catch {
      tell("Project context could not be saved.");
    }
  }, [prefKey, project, employer, splitMethod, pre, bw]);
  useEffect(() => {
    checkVersion.current++;
    setReport(null);
  }, [source, rows, specs, drawings, pre, bw]);
  useEffect(() => {
    revisionVersion.current++;
    setDelta(null);
    setRevisionRows(null);
  }, [rows, revision, pre, bw]);
  const dirty = rows !== base || shared !== approvedShared;
  const apiProject = sowProject.project;
  useEffect(() => {
    if (apiProject?.projectName) setProject(apiProject.projectName);
    if (apiProject?.client) setEmployer(apiProject.client);
  }, [apiProject]);
  const trades = [
      ...new Set(
        rows.flatMap((r) => [
          r.trade,
          ...(r.support || []).map((s) => s.trade),
        ]),
      ),
    ],
    activeTrade = trades.includes(trade) ? trade : trades[0] || "";
  const visible = rows.filter(
    (r) =>
      (tab !== "Trade Documents" || inPackage(r, activeTrade)) &&
      (tab !== "Shared Items" || shared.includes(r.ref)) &&
      (!review || r.confidence < 80) &&
      (!query ||
        (r.ref + " " + r.description + " " + r.trade)
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const pages = Math.max(1, Math.ceil(visible.length / 40)),
    currentPage = Math.min(page, pages - 1);
  const pageRows = visible.slice(currentPage * 40, (currentPage + 1) * 40);
  function switchTab(next: typeof tab) {
    setTab(next);
    setPage(0);
    setQuery("");
    setReview(false);
  }
  function changeRow(ref: string, updates: Partial<ScheduleRow>) {
    setRows((old) =>
      old.map((r) => (r.ref === ref ? { ...r, ...updates } : r)),
    );
  }
  async function run(revised = false) {
    const file = revised ? revision : source;
    if (!file || busy) return;
    if (
      !revised &&
      dirty &&
      !window.confirm("Replace the unsaved schedule preview?")
    )
      return;
    const revisionEpoch = revisionVersion.current;
    const token = ++ticket.current;
    setBusy(true);
    tell("Reading " + display(file) + "…");
    try {
      let next: ScheduleRow[];
      try {
        next = await parseSchedule(file, method, pre, bw);
      } catch (error) {
        if (!/\.(pdf|docx)$/i.test(file.name) || !(await aiAvailable()))
          throw error;
        const result = await askAI<{ schedule: ScheduleRow[] }>(
          "assistant",
          "Extract schedule rows from this tender only. Include ref, description, qty, unit, trade and package. Use " +
            method +
            ". Include preliminaries: " +
            pre +
            ". Include builders work: " +
            bw +
            ". Project " +
            project +
            ".\n" +
            (await readText(file)).slice(0, 165000),
        );
        const seen = new Map<string, number>();
        next = (result.schedule || [])
          .filter((r) => r.description && r.ref)
          .map((r) => {
            const ref = String(r.ref),
              n = (seen.get(ref) || 0) + 1;
            seen.set(ref, n);
            return {
              ...r,
              sourceRef: ref,
              ref: n === 1 ? ref : ref + " [" + n + "]",
              description: String(r.description),
              qty: String(r.qty ?? ""),
              unit: String(r.unit || ""),
              trade: String(r.trade || "Unassigned"),
              package: String(r.package || r.trade || "Unassigned"),
              source: file.name,
              confidence: 65,
            };
          });
        if (!next.length) throw error;
      }
      if (token !== ticket.current) return;
      if (revised) {
        if (revisionEpoch !== revisionVersion.current) return;
        next = alignRevision(rows, next);
        setRevisionRows(next);
        setDelta(compareRows(rows, next));
        switchTab("Revision Diff");
        tell("Revision compared with the current schedule.");
        return;
      }
      let classificationNotice = "";
      const online = await aiAvailable();
      const unknown = next.filter((r) => r.trade === "Unassigned");
      if (unknown.length && method === methods[0] && online) {
        for (let start = 0; start < unknown.length; start += 35) {
          if (token !== ticket.current) return;
          const group = unknown.slice(start, start + 35);
          tell(
            "Classifying work items " +
              (start + 1) +
              "–" +
              (start + group.length) +
              " of " +
              unknown.length +
              "…",
          );
          try {
            const result = await askAI<{ schedule: Partial<ScheduleRow>[] }>(
              "assistant",
              "Allocate these existing schedule rows to trades. Return schedule with the exact ref, trade and package for each evidenced match. Leave unsupported trades unassigned. Project: " +
                project +
                "; client: " +
                employer +
                ". Rows: " +
                JSON.stringify(
                  group.map(({ ref, description }) => ({ ref, description })),
                ),
            );
            for (const item of result.schedule || []) {
              const target = group.find((r) => r.ref === item.ref);
              if (
                target &&
                typeof item.trade === "string" &&
                item.trade.trim() &&
                item.trade !== "Unassigned"
              ) {
                target.trade = item.trade.trim();
                target.package = item.package || target.trade;
                target.confidence = 70;
              }
            }
          } catch {
            classificationNotice =
              " AI classification unavailable. Review unassigned items.";
            break;
          }
        }
      }
      if (token !== ticket.current) return;
      setReport(null);
      setRows(next);
      setShared(
        next
          .filter((r) => r.support?.length || approvedShared.includes(r.ref))
          .map((r) => r.ref),
      );
      setDelta(null);
      setPage(0);
      setTab("Trade Documents");
      tell(
        next.length +
          " items extracted. Review the split and apply your changes." +
          classificationNotice,
      );
    } catch (e) {
      if (token === ticket.current)
        tell(e instanceof Error ? e.message : "Could not read the schedule.");
    } finally {
      if (token === ticket.current) setBusy(false);
    }
  }
  async function checkDocuments(useSource = false) {
    if (busy || (!source && !rows.length) || !extra.length) return;
    const token = ++ticket.current,
      checkEpoch = checkVersion.current;
    setBusy(true);
    setReport(null);
    switchTab("Compliance Check");
    try {
      const items =
        source && (useSource || !rows.length)
          ? await parseSchedule(source, method, pre, bw)
          : rows;
      const docs: { name: string; text: string }[] = [],
        unreadable: string[] = [];
      for (const file of extra) {
        if (token !== ticket.current) return;
        tell("Checking " + display(file) + "…");
        try {
          const text = await readText(file);
          if (text.trim()) docs.push({ name: path(file), text });
          else unreadable.push(path(file));
        } catch {
          unreadable.push(path(file));
        }
      }
      const result = checkReferences(items, docs, unreadable);
      if (docs.length && (await aiAvailable())) {
        const schedule = items
          .map((r) => r.ref + " " + r.description.slice(0, 230))
          .join("\n")
          .slice(0, 145000);
        for (const doc of docs) {
          if (token !== ticket.current) return;
          const excerpt = doc.text.slice(0, 36000);
          try {
            const response = await askAI<{
              findings: {
                evidence: string;
                requirement: string;
                ref?: string;
                status: string;
              }[];
            }>(
              "schedule-check",
              JSON.stringify({ file: doc.name, excerpt, rows: schedule }),
            );
            for (const f of response.findings || [])
              if (
                f.status !== "Matched" &&
                f.evidence?.trim() &&
                excerpt.toLowerCase().includes(f.evidence.toLowerCase())
              ) {
                result.findings.push({
                  group: "Document review",
                  source: doc.name,
                  reference:
                    (items.some((r) => r.ref === f.ref) ? f.ref + " · " : "") +
                    f.requirement,
                  extract: f.evidence,
                });
              }
          } catch {
            break;
          }
        }
      }
      if (token !== ticket.current || checkEpoch !== checkVersion.current)
        return;
      setReport(result);
      tell(
        "Checked " +
          result.checked +
          " supporting documents. " +
          result.findings.length +
          " references or scope items to review.",
      );
    } catch (e) {
      if (token === ticket.current)
        tell(e instanceof Error ? e.message : "Could not check this schedule.");
    } finally {
      if (token === ticket.current) setBusy(false);
    }
  }
  async function convertSource(format: "Excel" | "CSV") {
    if (!source || busy) return;
    setBusy(true);
    try {
      const items = await parseSchedule(source, method, true, true);
      const table = toTable(items),
        name = display(source) + " - Converted schedule";
      if (format === "Excel") downloadReport(name, table);
      else {
        const escape = (cell: string | number) => {
          const value = String(cell),
            safe =
              /^\s*[=+@-]/.test(value) && !/^[-+]?\d+(\.\d+)?$/.test(value)
                ? "'" + value
                : value;
          return '"' + safe.replace(/"/g, '""') + '"';
        };
        const blob = new Blob(
          [
            "\uFEFF",
            table.map((row) => row.map(escape).join(",")).join("\r\n"),
          ],
          { type: "text/csv;charset=utf-8" },
        );
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name + ".csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
      tell(items.length + " rows exported to " + format + ".");
    } catch (e) {
      tell(e instanceof Error ? e.message : "Could not convert the schedule.");
    } finally {
      setBusy(false);
    }
  }
  function apply() {
    if (rows.some((r) => !r.trade.trim() || !r.description.trim())) {
      tell(
        "Every row needs a description and trade. Use Unassigned for items awaiting review.",
      );
      return false;
    }
    if (JSON.stringify(readSchedule(id)) !== loadedSchedule.current) {
      tell(
        "This schedule changed in another session. Reopen it before applying changes.",
      );
      return false;
    }
    try {
      saveSchedule(id, rows);
      loadedSchedule.current = JSON.stringify(rows);
      saveWork(id, (w) => ({ ...w, shared }));
      setBase(rows);
      setApprovedShared(shared);
      tell("Schedule saved to this project.");
      return true;
    } catch {
      tell("Could not save the schedule on this device.");
      return false;
    }
  }
  async function download() {
    try {
      const selectedRows = !included
        ? rows
        : rows.filter((r) => included.includes(r.trade));
      if (!selectedRows.length) throw Error("Select a trade to include.");
      await exportWorkbook(
        project,
        selectedRows,
        options,
        readWork(id).rates,
        employer,
        template,
      );
    } catch (e) {
      tell((e as Error).message);
    }
  }
  /** Adds uploaded specifications or drawings, with the old screen's file rules. */
  function addSupporting(files: FileList | null, kind: "spec" | "dwg") {
    const incoming = Array.from(files ?? []);
    const allowed = kind === "dwg" ? /\.pdf$/i : /\.(pdf|docx)$/i;
    const accepted = incoming.filter((f) => allowed.test(f.name));
    const rejected = incoming.filter((f) => !allowed.test(f.name));
    const set = kind === "dwg" ? setDrawings : setSpecs;
    set((old) => [
      ...old.filter((f) => !accepted.some((x) => path(x) === path(f))),
      ...accepted,
    ]);
    if (!rejected.length) return setUploadError("");
    const names =
      rejected
        .slice(0, 3)
        .map((f) => f.name)
        .join(", ") +
      (rejected.length > 3 ? " and " + (rejected.length - 3) + " more" : "");
    setUploadError(
      "File not added: " +
        names +
        ". " +
        (kind === "dwg"
          ? "Drawing schedules accept PDF files only."
          : "Specification sections accept PDF and Word (.docx) files only."),
    );
  }
  async function runSplit() {
    if (!splitSource)
      return setRunError(
        "Please select a schedule from EMS or upload a document in Step 1.",
      );
    if (sheets.loading)
      return setRunError("Sheets are still loading. Please wait.");
    if (sheets.error) return setRunError(sheets.error);
    if (!sheets.sheets.length)
      return setRunError("No sheets were found for this file.");
    if (!sheets.selected.length)
      return setRunError("Select at least one sheet.");
    setRunError("");
    runAbort.current?.abort();
    const controller = new AbortController();
    runAbort.current = controller;
    const label = "Processing: " + splitSource.label;
    setSplitRun({ label, finished: false });
    try {
      const result = await submitSowSplit(
        id,
        {
          source: splitSource,
          method: splitMethod,
          inclPrelims: pre,
          inclBwic: bw,
          sheetIndexes: sheets.selected,
          specifications: specs,
          drawings,
          revisedFile: revision,
        },
        controller.signal,
      );
      setSplitRun({ label, finished: true });
      await new Promise((done) => window.setTimeout(done, 300));
      if (controller.signal.aborted) return;
      setSplitOverride(result);
      setRunCount((n) => n + 1);
      setSplitRun(null);
    } catch (err) {
      if (controller.signal.aborted) return;
      // As before, a failed run leaves the empty screen and the reason by the button.
      setSplitOverride(null);
      setSplitRun(null);
      setRunError(
        sowErrorMessage(err, "Trade split failed. Please try again."),
      );
    }
  }
  /** Sets the revised schedule used by Compare Revision and sent with the split. Only .xlsx, as before. */
  function pickRevision(file: File | undefined, error?: string) {
    if (error !== undefined) {
      setRevisionError(error);
      setRevision(file);
      return;
    }
    if (file && !/\.xlsx$/i.test(file.name)) {
      const ext = (file.name.split(".").pop() || "").toUpperCase();
      setRevisionError(
        `Only Excel (.xlsx) files can be compared. You selected a ${ext} file.`,
      );
      return;
    }
    setRevisionError("");
    setRevision(file);
    setDelta(null);
    setRevisionRows(null);
  }
  function newSplit() {
    workbook.clearTemplate();
    setRevision(undefined);
    setRevisionError("");
    setSource(undefined);
    setSplitOverride(null);
    setRunError("");
  }
  const tabIcons = [
    ClipboardList,
    Package,
    Layers,
    Check,
    GitCompare,
    FileSpreadsheet,
  ];
  const reviewCount = rows.filter((row) => row.confidence < 80).length;
  const metrics = [
    {
      label: "Line items",
      value: rows.length,
      icon: ClipboardList,
      tone: "purple",
      view: tabs[0],
    },
    {
      label: "Trade packages",
      value: trades.filter((t) => t !== "Unassigned").length,
      icon: Package,
      tone: "blue",
      view: tabs[1],
    },
    {
      label: "Shared items",
      value: shared.length,
      icon: Layers,
      tone: "teal",
      view: tabs[2],
    },
    {
      label: "To review",
      value: reviewCount,
      icon: TriangleAlert,
      tone: "amber",
      view: tabs[0],
    },
  ];
  function selectSource(f?: File) {
    if (!f) return;
    if (!sowScheduleFile.test(f.name)) {
      const ext = f.name.includes(".")
        ? "." + f.name.split(".").pop()!.toLowerCase()
        : "";
      setFileError(
        "Only PDF, Excel and Word files (.pdf, .xlsx, .xls, .docx) are allowed." +
          (ext ? " You selected a " + ext + " file." : ""),
      );
      return;
    }
    setFileError("");
    setRunError("");
    setSource(f);
    setEmsIndex(-1);
    tell("");
  }
  return (
    <section ref={workspace} className="sow-module">
      <header className="sow-appbar">
        <button
          className="sow-back"
          type="button"
          aria-label="Back to Estimating"
          title="Back to Estimating"
          onClick={() => {
            if (
              !dirty ||
              window.confirm(
                "Leave without applying the current schedule changes?",
              )
            )
              back();
          }}
        >
          <ArrowLeft size={19} />
        </button>
        <div className="sow-app-title">
          <h2>Schedule of Works</h2>
          <span title={title}>{title}</span>
        </div>
      </header>
      <div
        className={
          "sow-workspace-grid with-source" + (compact ? " is-compact" : "")
        }
      >
        <aside
          id="sow-inputs"
          className="sow-intake"
          aria-label="Schedule setup"
        >
          <header className="sow-rail-head">
            <h3>Schedule of Works</h3>
            <p>Use documents from this project or upload a schedule.</p>
          </header>
          <Step
            number={1}
            title="Schedule of Works"
            open
            hint={source || emsFile ? "Loaded" : undefined}
          >
            {(source || emsFile) && (
              <div className="sow-loaded">
                <FileSpreadsheet size={18} />
                <span>
                  <strong>
                    {source ? "Uploaded schedule" : "Loaded from project"}
                  </strong>
                  {source ? (
                    <small title={path(source)}>{display(source)}</small>
                  ) : (
                    <small title={emsFile?.fileName}>{emsFile?.fileName}</small>
                  )}
                </span>
              </div>
            )}
            <label className="sow-file-select">
              <span>
                <FolderOpen size={14} /> Project documents
              </span>
              <select
                value={source ? "" : String(emsIndex)}
                disabled={!projectFiles.length}
                onChange={(e) => {
                  const index = Number(e.target.value);
                  setEmsIndex(index);
                  if (index >= 0) setSource(undefined);
                  setFileError("");
                  setRunError("");
                  tell("");
                }}
              >
                <option value="-1">
                  {!sowProject.project
                    ? "Loading project schedules…"
                    : projectFiles.length
                      ? "Select a project document"
                      : "No schedule in this project yet"}
                </option>
                {projectFiles.map((f, i) => (
                  <option key={i} value={i}>
                    {f.fileName}
                  </option>
                ))}
              </select>
            </label>
            <label
              className="sow-drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                selectSource(e.dataTransfer.files[0]);
              }}
            >
              <Upload size={19} />
              <span>
                <strong>
                  {source ? "Replace schedule" : "Upload schedule of works"}
                </strong>
                <small>PDF · Excel · Word</small>
              </span>
              <input
                aria-label="Upload schedule"
                type="file"
                accept={sowScheduleAccept}
                onChange={(e) => {
                  selectSource(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {fileError && (
              <small role="alert" className="sow-error sow-field-error">
                {fileError}
              </small>
            )}
            <SheetPicker
              sheets={sheets}
              onChange={(selected) => {
                sheets.setSelected(selected);
                setRunError("");
              }}
            />
            {/* As in the old screen, converting is offered for an uploaded PDF only. */}
            {source && /\.pdf$/i.test(source.name) && (
              <div className="sow-actions">
                {(["Excel", "CSV"] as const).map((format) => (
                  <button
                    key={format}
                    className="sow-convert"
                    disabled={busy}
                    onClick={() => void convertSource(format)}
                  >
                    <Download size={14} /> Convert to {format}
                  </button>
                ))}
              </div>
            )}
          </Step>
          <Step
            number={2}
            title="Specification & Drawings"
            open={supportingCount > 0}
            hint={
              !supporting && !supportingCount
                ? "Loading…"
                : supportingCount
                  ? supportingCount +
                    (supportingCount === 1 ? " file" : " files")
                  : "Optional"
            }
          >
            <div className="sow-project-docs">
              <span>
                <FolderOpen size={14} /> From this project
              </span>
              <div>
                {(["Specifications", "Drawings"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={!supporting}
                    onClick={() => setDocsDialog(kind)}
                  >
                    {kind}
                    {supporting &&
                      ` (${(kind === "Drawings" ? supporting.drawings : supporting.specifications).length})`}
                  </button>
                ))}
              </div>
              {!supporting ? (
                <small>Loading specifications and drawings…</small>
              ) : (
                sowProject.supportingError && (
                  <small role="alert" className="sow-error">
                    {sowProject.supportingError}
                  </small>
                )
              )}
            </div>
            <label>
              Upload specifications
              <input
                type="file"
                multiple
                accept=".pdf,.docx"
                onChange={(e) => {
                  addSupporting(e.target.files, "spec");
                  e.target.value = "";
                }}
              />
            </label>
            <label>
              Upload drawing schedules
              <input
                type="file"
                multiple
                accept=".pdf"
                onChange={(e) => {
                  addSupporting(e.target.files, "dwg");
                  e.target.value = "";
                }}
              />
            </label>
            {uploadError && (
              <small role="alert" className="sow-error sow-field-error">
                {uploadError}
              </small>
            )}
            {extra.length > 0 && (
              <ul className="sow-upload-list" aria-label="Uploaded files">
                {[
                  ...specs.map((f) => ["spec", f] as const),
                  ...drawings.map((f) => ["dwg", f] as const),
                ].map(([kind, f]) => (
                  <li key={kind + path(f)}>
                    <b className={kind}>
                      {kind === "dwg" ? "Drawing" : "Spec"}
                    </b>
                    <span title={display(f)}>{display(f)}</span>
                    <button
                      type="button"
                      aria-label={"Remove " + display(f)}
                      onClick={() =>
                        (kind === "dwg" ? setDrawings : setSpecs)((old) =>
                          old.filter((x) => x !== f),
                        )
                      }
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Step>
          <Step number={3} title="Project Context">
            <label>
              Project name
              <input
                value={project}
                onChange={(e) => setProject(e.target.value)}
              />
            </label>
            <label>
              Client
              <input
                value={employer}
                onChange={(e) => setEmployer(e.target.value)}
              />
            </label>
          </Step>
          <Step number={4} title="Trade Split Options">
            <label>
              Identify trades by
              <select
                value={splitMethod}
                onChange={(e) =>
                  setSplitMethod(e.target.value as SowSplitMethod)
                }
              >
                {sowSplitMethods.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={pre}
                onChange={(e) => setPre(e.target.checked)}
              />
              Include preliminaries
            </label>
            <label>
              <input
                type="checkbox"
                checked={bw}
                onChange={(e) => setBw(e.target.checked)}
              />
              Include builder’s work
            </label>
          </Step>
          <Step number={5} title="Compare Revised Schedule">
            <p className="sow-manual">
              Upload a revised schedule issued without tracked changes. AI will
              compare it against the current schedule, highlight new, amended
              and deleted items, and automatically update the trade documents.
            </p>
            <label>
              Revised schedule
              <input
                type="file"
                accept=".pdf,.xlsx,.xls,.xlsm,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) pickRevision(file);
                }}
              />
            </label>
            {revision && (
              <small className="sow-rev-chosen">
                <FileSpreadsheet size={13} /> {revision.name}
              </small>
            )}
            {revisionError && (
              <small role="alert" className="sow-error sow-field-error">
                {revisionError}
              </small>
            )}
          </Step>
          <div className="sow-run">
            <button
              className="sow-primary"
              disabled={!splitSource || Boolean(splitRun)}
              onClick={() => void runSplit()}
            >
              <Scissors size={16} />
              {splitRun ? "Processing…" : "Run trade split"}
            </button>
            {splitRun ? (
              <small className="sow-run-hint">
                This may take around 2 minutes — please keep this page open.
              </small>
            ) : (
              runError && (
                <small role="alert" className="sow-error sow-run-hint">
                  {runError}
                </small>
              )
            )}
          </div>
        </aside>
        <div className={"sow-results" + (!hasResults ? " sow-empty" : "")}>
          {splitRun ? (
            <SplitProgress
              key="run"
              label={splitRun.label}
              speed="slow"
              finished={splitRun.finished}
            />
          ) : saved.phase !== "ready" && splitOverride === undefined ? (
            <SplitProgress
              key="saved"
              label="Loading saved trade split…"
              speed="fast"
              finished={saved.phase === "finishing"}
            />
          ) : split ? (
            <SplitResults
              key={runCount}
              jobId={id}
              split={split}
              onNewSplit={newSplit}
              onSplitChange={setSplitOverride}
              revisedFile={revision}
              revisedFileError={revisionError}
              onRevisedFile={pickRevision}
              workbook={workbook}
            />
          ) : (
            <>
              {rows.length > 0 && (
                <div className="sow-result-head">
                  <div>
                    <h3>Trade split</h3>
                    <small>
                      {rows.length.toLocaleString("en-GB")} line items ·{" "}
                      {trades.length} packages
                    </small>
                  </div>
                  <button
                    onClick={() =>
                      void downloadPackages(project, rows).catch(() =>
                        tell("Could not create trade documents."),
                      )
                    }
                  >
                    <Download size={14} /> Download trade packages
                  </button>
                  <button
                    disabled={dirty || !trades.some((t) => t !== "Unassigned")}
                    title={
                      dirty
                        ? "Apply changes before creating enquiry drafts"
                        : "Create enquiry drafts for the selected project"
                    }
                    onClick={() => {
                      try {
                        const n = makeEnquiries(id, title, trades);
                        const notice = n
                          ? n + " enquiry drafts created in Enquiry Management."
                          : "Enquiry drafts already exist for these trades.";
                        setDraftNotice(notice);
                        tell(notice);
                      } catch {
                        tell("Could not create enquiries.");
                      }
                    }}
                  >
                    <Send size={14} /> Create enquiry drafts
                  </button>
                </div>
              )}
              {message && (
                <p role="status">
                  <span aria-hidden="true">●</span>
                  {message}
                  {message === draftNotice && !dirty && (
                    <button className="sow-open-ems" onClick={openEnquiries}>
                      Open Enquiry Management <ArrowUpRight size={13} />
                    </button>
                  )}
                </p>
              )}
              {(rows.length > 0 || tab === "Compliance Check") && (
                <>
                  <label className="sow-view-picker">
                    <span>Schedule view</span>
                    <select
                      aria-label="Schedule view"
                      value={tab}
                      onChange={(e) => switchTab(e.target.value as typeof tab)}
                    >
                      {tabs.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <nav aria-label="Schedule views">
                    {tabs.map((t, i) => {
                      const Icon = tabIcons[i];
                      return (
                        <button
                          key={t}
                          aria-pressed={tab === t}
                          onClick={() => switchTab(t)}
                        >
                          <Icon size={15} />
                          {t}
                          {t === "Shared Items" && shared.length > 0 && (
                            <small>{shared.length}</small>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </>
              )}
              {rows.length > 0 && (
                <div className="sow-metrics">
                  {metrics.map(({ label, value, icon: Icon, tone, view }) => (
                    <button
                      key={label}
                      className={"sow-metric " + tone}
                      aria-label={"View " + label.toLowerCase()}
                      onClick={() => {
                        switchTab(view);
                        setReview(label === "To review");
                      }}
                    >
                      <span className="sow-metric-icon">
                        <Icon size={17} />
                      </span>
                      <span className="sow-metric-number">
                        {value.toLocaleString("en-GB")}
                      </span>
                      <span>{label}</span>
                      <ArrowUpRight size={13} className="sow-metric-arrow" />
                    </button>
                  ))}
                </div>
              )}
              {tab === "Compliance Check" ? (
                <div className="sow-content">
                  <h3>Check scope against the tender documents</h3>
                  <p>
                    Compare specification clauses and drawing references in both
                    directions. Review a flagged reference against its source
                    before treating it as missing.
                  </p>
                  <div className="sow-actions">
                    <button
                      onClick={() => {
                        requestAnimationFrame(() => {
                          const section =
                            document.getElementById("sow-supporting");
                          if (section instanceof HTMLDetailsElement) {
                            section.open = true;
                            section.scrollIntoView({ block: "nearest" });
                          }
                        });
                      }}
                    >
                      Select supporting documents
                    </button>
                    <button
                      className="sow-primary"
                      disabled={
                        busy || !extra.length || (!rows.length && !source)
                      }
                      onClick={() => void checkDocuments()}
                    >
                      Run compliance check
                    </button>
                  </div>
                  {report && (
                    <>
                      <p>
                        {report.checked} documents read · {report.matched}{" "}
                        matching references · {report.findings.length} to review
                      </p>
                      {report.unreadable.map((n) => (
                        <p key={n}>Could not read {n}</p>
                      ))}
                      <div className="sow-groups">
                        {(
                          [
                            "Document to schedule",
                            "Schedule to documents",
                            "Document review",
                          ] as const
                        ).map((g) => {
                          const items = report.findings.filter(
                            (f) => f.group === g,
                          );
                          return (
                            <details key={g} open={items.length > 0}>
                              <summary>
                                {g}
                                <b>{items.length}</b>
                              </summary>
                              {items.map((f, i) => (
                                <article key={i}>
                                  <strong>{f.reference}</strong>
                                  <small>{f.source}</small>
                                  <p>{f.extract}</p>
                                </article>
                              ))}
                            </details>
                          );
                        })}
                      </div>
                      <button
                        onClick={() =>
                          downloadReport(project + " - Compliance check", [
                            ["Direction", "Reference", "Source", "Extract"],
                            ...report.findings.map((f) => [
                              f.group,
                              f.reference,
                              f.source,
                              f.extract,
                            ]),
                            ...report.unreadable.map((n) => [
                              "Unreadable",
                              "",
                              n,
                              "",
                            ]),
                          ])
                        }
                      >
                        Export check report
                      </button>
                    </>
                  )}
                </div>
              ) : tab === "Revision Diff" ? (
                <div key={tab} className="sow-content">
                  <label>
                    Upload revised schedule
                    <input
                      type="file"
                      accept=".xlsx,.csv,.tsv,.pdf,.docx"
                      onChange={(e) => {
                        setRevision(e.target.files?.[0]);
                        setDelta(null);
                        setRevisionRows(null);
                      }}
                    />
                  </label>
                  <button
                    disabled={!revision || !rows.length || busy}
                    onClick={() => void run(true)}
                  >
                    Compare revision
                  </button>
                  {delta && (
                    <>
                      <h3>
                        {delta.filter((c) => c.kind !== "Unchanged").length}{" "}
                        changes
                      </h3>
                      {delta.some((c) => c.kind !== "Unchanged") &&
                        revisionRows && (
                          <button
                            onClick={() => {
                              setRows(revisionRows);
                              setShared(
                                revisionRows
                                  .filter(
                                    (r) =>
                                      r.support?.length ||
                                      shared.includes(r.ref),
                                  )
                                  .map((r) => r.ref),
                              );
                              setRevisionRows(null);
                              switchTab("Full Schedule");
                              tell(
                                "Revision loaded. Apply changes to save the updated trade documents.",
                              );
                            }}
                          >
                            Use revised schedule
                          </button>
                        )}
                      <button
                        onClick={() =>
                          downloadReport(
                            project + " - Revision report",
                            revisionTable(delta),
                          )
                        }
                      >
                        Export revision report
                      </button>
                      <RevisionGroups changes={delta} />
                    </>
                  )}
                </div>
              ) : tab === "Create Workbook" ? (
                <div key={tab} className="sow-content sow-workbook">
                  <label>
                    Base workbook (optional)
                    <input
                      type="file"
                      accept=".xlsx"
                      onChange={(e) => setTemplate(e.target.files?.[0])}
                    />
                  </label>
                  {template && (
                    <small>
                      Generated sheets will be added to a copy of{" "}
                      {template.name}.
                    </small>
                  )}
                  <fieldset>
                    <legend>Workbook sheets</legend>
                    {bookOptions.map((o) => (
                      <label key={o}>
                        <input
                          type="checkbox"
                          checked={options.includes(o)}
                          onChange={(e) =>
                            setOptions(
                              e.target.checked
                                ? [...options, o]
                                : options.filter((x) => x !== o),
                            )
                          }
                        />
                        {o}
                      </label>
                    ))}
                  </fieldset>
                  <fieldset>
                    <legend>Trades to include</legend>
                    {trades.map((t) => (
                      <label key={t}>
                        <input
                          type="checkbox"
                          checked={!included || included.includes(t)}
                          onChange={(e) =>
                            include(
                              e.target.checked
                                ? [...(included || trades), t]
                                : (included || trades).filter((x) => x !== t),
                            )
                          }
                        />
                        {t}
                      </label>
                    ))}
                  </fieldset>
                  <button
                    className="action-dark"
                    disabled={
                      !rows.length ||
                      !options.some((o) => o !== "Rate cross-links")
                    }
                    onClick={() => download()}
                  >
                    Create & download tender workbook
                  </button>
                </div>
              ) : (
                <div
                  key={tab}
                  className={
                    "sow-content" +
                    (tab === "Trade Documents" ? " sow-package-view" : "")
                  }
                >
                  {tab === "Trade Documents" && trades.length > 0 && (
                    <nav className="sow-catalog" aria-label="Identified trades">
                      <h4>Identified trades</h4>
                      {trades.map((t) => (
                        <button
                          key={t}
                          aria-pressed={activeTrade === t}
                          onClick={() => {
                            setTrade(t);
                            setPage(0);
                            setQuery("");
                          }}
                        >
                          {t}{" "}
                          <b>{rows.filter((r) => inPackage(r, t)).length}</b>
                        </button>
                      ))}
                    </nav>
                  )}
                  {rows.length > 0 && (
                    <div className="sow-list-heading">
                      <h3>
                        {tab === "Full Schedule"
                          ? "Schedule items"
                          : tab === "Shared Items"
                            ? "Shared scope"
                            : activeTrade}
                      </h3>
                      {dirty && <small>Unsaved changes</small>}
                    </div>
                  )}
                  {rows.length > 0 && (
                    <div className="sow-actions sow-toolbar">
                      {tab === "Trade Documents" && (
                        <select
                          aria-label="Trade document"
                          value={activeTrade}
                          onChange={(e) => {
                            setTrade(e.target.value);
                            setPage(0);
                          }}
                        >
                          {trades.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      )}
                      <span className="sow-search">
                        <Search size={15} />
                        <input
                          aria-label="Search schedule"
                          placeholder="Search by reference, work or trade"
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setPage(0);
                          }}
                        />
                      </span>
                      <label>
                        <input
                          type="checkbox"
                          checked={review}
                          onChange={(e) => setReview(e.target.checked)}
                        />
                        Needs review
                      </label>
                      <button
                        disabled={!dirty || busy}
                        onClick={() => {
                          setRows(base);
                          setShared(approvedShared);
                          tell("Changes discarded.");
                        }}
                      >
                        Discard
                      </button>
                      <button
                        className="sow-primary"
                        disabled={!dirty || busy}
                        onClick={apply}
                      >
                        Apply changes
                      </button>
                      <button
                        disabled={!visible.length}
                        onClick={() =>
                          downloadReport(
                            project +
                              " - " +
                              (tab === "Trade Documents" ? activeTrade : tab),
                            tab === "Trade Documents" || tab === "Shared Items"
                              ? packageTable(visible)
                              : toTable(visible),
                          )
                        }
                      >
                        <Download size={13} /> Export Excel
                      </button>
                    </div>
                  )}
                  {tab === "Trade Documents" && visible.length > 0 && (
                    <TradePreview
                      trade={activeTrade}
                      items={pageRows}
                      filtered={visible}
                      rates={readWork(id).rates}
                      edit={(ref) => {
                        switchTab("Full Schedule");
                        setQuery(ref);
                        setEditing(ref);
                      }}
                    />
                  )}
                  {tab !== "Trade Documents" && visible.length > 0 && (
                    <div className="sow-scroll">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Shared",
                              "Ref",
                              "Description",
                              "Qty",
                              "Unit",
                              "Trade",
                              "Confidence",
                            ].map((h) => (
                              <th key={h}>{h}</th>
                            ))}
                            {tab === "Shared Items" && (
                              <th>Supporting trades and scope</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {pageRows.map((r, i) => (
                            <Fragment key={r.ref}>
                              {r.section &&
                                (i === 0 ||
                                  pageRows[i - 1].section !== r.section) && (
                                  <tr className="sow-section-row">
                                    <th
                                      colSpan={tab === "Shared Items" ? 8 : 7}
                                      scope="rowgroup"
                                    >
                                      {r.section}
                                    </th>
                                  </tr>
                                )}
                              <tr>
                                <td data-label="Shared">
                                  <input
                                    aria-label={"Mark " + r.ref + " as shared"}
                                    type="checkbox"
                                    checked={shared.includes(r.ref)}
                                    onChange={(e) => {
                                      setShared(
                                        e.target.checked
                                          ? [...shared, r.ref]
                                          : shared.filter((x) => x !== r.ref),
                                      );
                                      if (
                                        !e.target.checked &&
                                        r.support?.length
                                      )
                                        changeRow(r.ref, { support: [] });
                                    }}
                                  />
                                </td>
                                <td data-label="Ref" title={r.source}>
                                  {r.sourceRef || r.ref}
                                </td>
                                <td className="sow-description">
                                  {editing === r.ref ? (
                                    <textarea
                                      aria-label="Item description"
                                      className="field"
                                      value={r.description}
                                      onChange={(e) =>
                                        changeRow(r.ref, {
                                          description: e.target.value,
                                        })
                                      }
                                    />
                                  ) : (
                                    r.description
                                  )}
                                  <button
                                    className="sow-edit"
                                    onClick={() =>
                                      setEditing(editing === r.ref ? "" : r.ref)
                                    }
                                  >
                                    {editing === r.ref ? "Done" : "Edit"}
                                  </button>
                                </td>
                                <td data-label="Quantity">
                                  {editing === r.ref ? (
                                    <input
                                      aria-label="Item quantity"
                                      value={r.qty}
                                      onChange={(e) =>
                                        changeRow(r.ref, {
                                          qty: e.target.value,
                                        })
                                      }
                                    />
                                  ) : (
                                    r.qty
                                  )}
                                </td>
                                <td data-label="Unit">
                                  {editing === r.ref ? (
                                    <input
                                      aria-label="Item unit"
                                      value={r.unit}
                                      onChange={(e) =>
                                        changeRow(r.ref, {
                                          unit: e.target.value,
                                        })
                                      }
                                    />
                                  ) : (
                                    r.unit
                                  )}
                                </td>
                                <td data-label="Lead trade">
                                  <input
                                    aria-label={"Trade for " + r.ref}
                                    list="sow-trades"
                                    value={r.trade}
                                    onChange={(e) =>
                                      changeRow(r.ref, {
                                        manualTrade: true,
                                        trade: e.target.value,
                                        package: e.target.value,
                                        support: r.support?.filter(
                                          (s) => s.trade !== e.target.value,
                                        ),
                                        confidence: 100,
                                      })
                                    }
                                  />
                                </td>
                                <td data-label="Confidence">
                                  <span
                                    className={
                                      "sow-confidence " +
                                      (r.confidence < 80 ? "review" : "")
                                    }
                                  >
                                    {r.confidence}%
                                  </span>
                                </td>
                                {tab === "Shared Items" && (
                                  <td className="sow-support">
                                    {(r.support || []).map((s, i) => (
                                      <label key={s.trade}>
                                        {s.trade}
                                        <input
                                          aria-label={"Scope for " + s.trade}
                                          value={s.scope}
                                          onChange={(e) =>
                                            changeRow(r.ref, {
                                              support: r.support?.map(
                                                (item, j) =>
                                                  i === j
                                                    ? {
                                                        ...item,
                                                        scope: e.target.value,
                                                      }
                                                    : item,
                                              ),
                                            })
                                          }
                                        />
                                        <button
                                          aria-label={"Remove " + s.trade}
                                          onClick={() =>
                                            changeRow(r.ref, {
                                              support: r.support?.filter(
                                                (x) => x.trade !== s.trade,
                                              ),
                                            })
                                          }
                                        >
                                          ×
                                        </button>
                                      </label>
                                    ))}
                                    <select
                                      aria-label={
                                        "Add supporting trade for " + r.ref
                                      }
                                      value=""
                                      onChange={(e) =>
                                        changeRow(r.ref, {
                                          support: [
                                            ...(r.support || []),
                                            {
                                              trade: e.target.value,
                                              scope: "",
                                            },
                                          ],
                                        })
                                      }
                                    >
                                      <option value="">
                                        Add supporting trade
                                      </option>
                                      {trades
                                        .filter(
                                          (t) =>
                                            t !== "Unassigned" &&
                                            !inPackage(r, t),
                                        )
                                        .map((t) => (
                                          <option key={t}>{t}</option>
                                        ))}
                                    </select>
                                  </td>
                                )}
                              </tr>
                            </Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <datalist id="sow-trades">
                    {trades.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </datalist>
                  {!visible.length &&
                    (!rows.length ? (
                      <div className="sow-welcome">
                        <FileSpreadsheet size={47} strokeWidth={1.25} />
                        <h3>Ready to process your Schedule of Works</h3>
                        <p>
                          Choose a schedule from your project or upload a file.
                          Add specifications and drawings to check the scope
                          before splitting it into trade packages.
                        </p>
                        <div className="sow-flow">
                          <span>
                            <FolderOpen />
                            <b>Project docs</b>
                            <small>Source schedule</small>
                          </span>
                          <ArrowRight />
                          <span>
                            <Search />
                            <b>Check gaps</b>
                            <small>Specs &amp; drawings</small>
                          </span>
                          <ArrowRight />
                          <span>
                            <Scissors />
                            <b>Trade split</b>
                            <small>One per trade</small>
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="sow-empty-state">
                        <FileText size={22} />
                        <strong>
                          {tab === "Shared Items"
                            ? "No shared items in this view"
                            : "No matching items"}
                        </strong>
                        <small>
                          {tab === "Shared Items"
                            ? "Mark a shared row in Full Schedule to assign supporting trades."
                            : "Try a different search or turn off the review filter."}
                        </small>
                      </div>
                    ))}
                  {rows.length > 0 && (
                    <div className="sow-actions sow-paging">
                      <small>
                        {visible.length} items · Page {currentPage + 1} of{" "}
                        {pages}
                      </small>
                      <button
                        disabled={!currentPage}
                        onClick={() => setPage(currentPage - 1)}
                      >
                        Previous
                      </button>
                      <button
                        disabled={currentPage + 1 >= pages}
                        onClick={() => setPage(currentPage + 1)}
                      >
                        Next
                      </button>
                    </div>
                  )}
                  {tab === "Full Schedule" && (
                    <details className="sow-manual">
                      <summary>Add work item</summary>
                      <form
                        className="sow-actions"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget),
                            v = (k: string) => String(f.get(k) || "").trim();
                          if (!v("Description")) return;
                          setRows([
                            ...rows,
                            {
                              ref: "W-" + crypto.randomUUID().slice(0, 8),
                              description: v("Description"),
                              qty: v("Quantity"),
                              unit: v("Unit"),
                              trade: v("Trade") || "Unassigned",
                              package: v("Trade") || "Unassigned",
                              confidence: v("Trade") ? 100 : 0,
                            },
                          ]);
                          e.currentTarget.reset();
                        }}
                      >
                        {["Description", "Quantity", "Unit", "Trade"].map(
                          (k) => (
                            <input
                              key={k}
                              name={k}
                              aria-label={k}
                              placeholder={k}
                              required
                            />
                          ),
                        )}
                        <button>Add item</button>
                      </form>
                    </details>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {docsDialog && supporting && (
        <SupportingDocsDialog
          title={docsDialog}
          files={
            docsDialog === "Drawings"
              ? supporting.drawings
              : supporting.specifications
          }
          onClose={() => setDocsDialog(null)}
        />
      )}
    </section>
  );
}
