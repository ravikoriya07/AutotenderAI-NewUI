import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  Scissors,
  Search,
  Upload,
} from "lucide-react";
import { documentPath } from "../../../shared/tenderPack";
import { downloadReport } from "../../../shared/office";
import type { ScheduleRow } from "../work";
import { methods, parseSchedule, type Method } from "./parse";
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
}: {
  id: string;
  title: string;
  client: string;
  back: () => void;
}) {
  const prefKey = "autotender-sow-context:" + id;
  const [prefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(prefKey) || "{}") || {};
    } catch {
      return {};
    }
  });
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
    [revisionError, setRevisionError] = useState("");
  // The Create Workbook template stays when the split runs again, like before.
  const workbook = useWorkbookForm(id);
  const [busy, setBusy] = useState(false),
    [message, tell] = useState("");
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
  const apiProject = sowProject.project;
  useEffect(() => {
    if (apiProject?.projectName) setProject(apiProject.projectName);
    if (apiProject?.client) setEmployer(apiProject.client);
  }, [apiProject]);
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
  }
  function newSplit() {
    workbook.clearTemplate();
    setRevision(undefined);
    setRevisionError("");
    setSource(undefined);
    setSplitOverride(null);
    setRunError("");
  }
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
          onClick={back}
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
            {message && (
              <small role="status" className="sow-run-hint">
                {message}
              </small>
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
        <div className={"sow-results" + (!split ? " sow-empty" : "")}>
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
            <div className="sow-content">
              <div className="sow-welcome">
                <FileText size={47} strokeWidth={1.25} />
                <h3>Ready to process your Schedule of Works</h3>
                <p>
                  Documents already parsed by the EMS are available
                  automatically. Upload here if documents haven&apos;t been
                  loaded yet — then convert, check for gaps against spec and
                  drawings, and split by trade.
                </p>
                <div className="sow-flow">
                  <span>
                    <Globe />
                    <b>EMS Docs</b>
                    <small>Auto-loaded</small>
                  </span>
                  <ArrowRight />
                  <span>
                    <Search />
                    <b>Check Gaps</b>
                    <small>vs Spec &amp; Dwgs</small>
                  </span>
                  <ArrowRight />
                  <span>
                    <Scissors />
                    <b>Trade Split</b>
                    <small>One per trade</small>
                  </span>
                </div>
              </div>
            </div>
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
