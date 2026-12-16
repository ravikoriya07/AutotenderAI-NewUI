import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleCheck,
  CircleX,
  FileSpreadsheet,
  FileText,
  Globe,
  LoaderCircle,
  PencilRuler,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { documentPath } from "../../../shared/tenderPack";
import { methods, parseSchedule } from "./parse";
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
/** File names in a step header are cut like the old screen. */
const shortName = (name: string) =>
  name.length > 18 ? name.substring(0, 16) + "…" : name;
/** "120 KB · PDF", as on the old file pill. */
function fileMeta(f: File) {
  const kb = Math.round(f.size / 1024);
  const ext = (f.name.split(".").pop() || "").toUpperCase();
  return (
    (kb > 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB") + " · " + ext
  );
}
/** Quoted CSV cell; a leading formula sign is escaped. */
function csvCell(cell: string) {
  const safe =
    /^\s*[=+@-]/.test(cell) && !/^[-+]?\d+(\.\d+)?$/.test(cell)
      ? "'" + cell
      : cell;
  return '"' + safe.replace(/"/g, '""') + '"';
}

type StepId = 1 | 2 | 3 | 4 | 5;

function Step({
  number,
  title,
  children,
  open = false,
  hint,
  stepRef,
}: {
  number: StepId;
  title: string;
  children: React.ReactNode;
  open?: boolean;
  hint?: string;
  stepRef: (el: HTMLDetailsElement | null) => void;
}) {
  return (
    <details
      ref={stepRef}
      id={number === 2 ? "sow-supporting" : undefined}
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

/** A dashed drop zone that also opens the file picker, like the old upload areas. */
function DropZone({
  label,
  hint,
  icon,
  accept,
  multiple,
  inputLabel,
  onFiles,
}: {
  label: string;
  hint: string;
  icon: React.ReactNode;
  accept: string;
  multiple?: boolean;
  inputLabel: string;
  onFiles: (files: FileList) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={"sow-drop" + (over ? " is-over" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFiles(e.dataTransfer.files);
      }}
    >
      {icon}
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input
        aria-label={inputLabel}
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={(e) => {
          if (e.target.files) onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export default function ScheduleWorkspace({
  id,
  title,
  back,
}: {
  id: string;
  title: string;
  back: () => void;
}) {
  const sowProject = useSowProject(id);
  const saved = useSavedSplit(id);
  const projectFiles = sowProject.project?.files ?? [];
  const supporting = sowProject.supporting;
  const [source, setSource] = useState<File>(),
    [emsIndex, setEmsIndex] = useState(-1),
    [fileError, setFileError] = useState(""),
    [emsNotice, setEmsNotice] = useState(""),
    [specs, setSpecs] = useState<File[]>([]),
    [drawings, setDrawings] = useState<File[]>([]),
    [uploadError, setUploadError] = useState("");
  const extra = [...specs, ...drawings];
  const emsFile = source ? undefined : projectFiles[emsIndex];
  const pickedEms = projectFiles[emsIndex];
  const emsPath = pickedEms?.filePath,
    emsName = pickedEms?.fileName;
  /** What Run AI Trade Split sends: an uploaded file wins over a project file, as before. */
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
  const loadingSaved = saved.phase !== "ready" && splitOverride === undefined;
  // The old button was busy while a split ran or the saved split loaded.
  const processing = Boolean(splitRun) || loadingSaved;
  const runAbort = useRef<AbortController | null>(null);
  useEffect(() => () => runAbort.current?.abort(), []);
  const supportingCount =
    (supporting?.specifications.length ?? 0) +
    (supporting?.drawings.length ?? 0) +
    extra.length;
  const [docsDialog, setDocsDialog] = useState<
    "Specifications" | "Drawings" | null
  >(null);
  // Not saved between visits: the old screen started from these every time.
  const [project, setProject] = useState(title),
    [employer, setEmployer] = useState(""),
    [splitMethod, setSplitMethod] = useState<SowSplitMethod>("ai"),
    [pre, setPre] = useState(true),
    [bw, setBw] = useState(true);
  const [revision, setRevision] = useState<File>(),
    [revisionError, setRevisionError] = useState("");
  // The Create Workbook template stays when the split runs again, like before.
  const workbook = useWorkbookForm(id);
  const [converting, setConverting] = useState(false),
    [convertStatus, setConvertStatus] = useState<{
      ok: boolean;
      text: string;
    } | null>(null);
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

  // Steps open like the old sections: they open on these events and never close by themselves.
  const steps = useRef<Partial<Record<StepId, HTMLDetailsElement | null>>>({});
  const stepRef = (n: StepId) => (el: HTMLDetailsElement | null) => {
    steps.current[n] = el;
  };
  const expand = (n: StepId) => {
    const el = steps.current[n];
    if (el) el.open = true;
  };
  useEffect(() => {
    if (sheets.loading) expand(1);
  }, [sheets.loading]);
  const projectDocs =
    (supporting?.specifications.length ?? 0) +
    (supporting?.drawings.length ?? 0);
  useEffect(() => {
    if (!sowProject.supportingError && projectDocs > 0) expand(2);
  }, [projectDocs, sowProject.supportingError]);

  // Project name and client come from GET /sow/find; the client stays blank without one, as before.
  const apiProject = sowProject.project;
  useEffect(() => {
    if (!apiProject) return;
    setProject(apiProject.projectName || title);
    setEmployer(apiProject.client || "");
  }, [apiProject, title]);

  /** Old "Convert to Excel / CSV": reads the uploaded PDF and saves a CSV. */
  async function convertSource() {
    if (!source || converting) return;
    setConverting(true);
    setConvertStatus(null);
    try {
      const items = await parseSchedule(source, methods[0], true, true);
      const lines = [
        "Ref,Section,Description,Qty,Unit",
        ...items.map((r) =>
          [r.sourceRef || r.ref, r.section || "", r.description, r.qty, r.unit]
            .map((v) => csvCell(String(v ?? "")))
            .join(","),
        ),
      ];
      const url = URL.createObjectURL(
        new Blob(["﻿", lines.join("\r\n")], {
          type: "text/csv;charset=utf-8",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = source.name.replace(/\.[^.]+$/, "") + "_converted.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setConvertStatus({
        ok: true,
        text: "Downloaded as CSV — open in Excel to save as .xlsx",
      });
    } catch (e) {
      setConvertStatus({
        ok: false,
        text:
          e instanceof Error && e.message
            ? e.message
            : "Could not convert the schedule.",
      });
    } finally {
      setConverting(false);
    }
  }
  /** Adds uploaded specifications or drawings, with the old screen's file rules. */
  function addSupporting(files: FileList | null, kind: "spec" | "dwg") {
    const incoming = Array.from(files ?? []);
    const allowed = kind === "dwg" ? /\.pdf$/i : /\.(pdf|docx)$/i;
    const accepted = incoming.filter((f) => allowed.test(f.name));
    const rejected = incoming.filter((f) => !allowed.test(f.name));
    (kind === "dwg" ? setDrawings : setSpecs)((old) => [...old, ...accepted]);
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
  function showRunError(message: string) {
    setRunError(message);
    expand(1);
  }
  async function runSplit() {
    if (processing) return;
    if (!splitSource)
      return showRunError(
        "Please select a schedule from EMS or upload a document in Step 1.",
      );
    if (sheets.loading)
      return showRunError("Sheets are still loading. Please wait.");
    if (sheets.error) return showRunError(sheets.error);
    if (!sheets.sheets.length)
      return showRunError("No sheets were found for this file.");
    if (!sheets.selected.length)
      return showRunError("Select at least one sheet.");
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
      showRunError(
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
  /** Old 409 Reload: loads the saved split again behind the loading screen, then opens Full Schedule. */
  function reloadSaved() {
    setSplitOverride(undefined);
    saved.reload();
    setRunCount((n) => n + 1);
  }
  /** Old resetSplit: clears the upload, supporting uploads, template and revised file; keeps the options and EMS pick. */
  function newSplit() {
    workbook.clearTemplate();
    setRevision(undefined);
    setRevisionError("");
    setSource(undefined);
    setConvertStatus(null);
    setSpecs([]);
    setDrawings([]);
    setUploadError("");
    setSplitOverride(null);
    setRunError("");
    expand(1);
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
    setEmsNotice("");
    setConvertStatus(null);
    setSource(f);
    setEmsIndex(-1);
    expand(1);
  }
  /** Old "change" on the file pill: back to the EMS list and the drop zone. */
  function clearSource() {
    setSource(undefined);
    setConvertStatus(null);
    setRunError("");
    expand(1);
  }
  const step1Hint = source
    ? shortName(source.name)
    : emsFile
      ? shortName(emsFile.fileName)
      : undefined;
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
            hint={step1Hint}
            stepRef={stepRef(1)}
          >
            {source ? (
              <>
                <div className="sow-file-pill">
                  <FileText size={16} />
                  <strong title={path(source)}>{display(source)}</strong>
                  <small>{fileMeta(source)}</small>
                  <button type="button" onClick={clearSource}>
                    change
                  </button>
                </div>
                {/* As in the old screen, converting is offered for an uploaded PDF only. */}
                {/\.pdf$/i.test(source.name) && (
                  <div className="sow-convert-box">
                    <button
                      type="button"
                      className="sow-convert"
                      disabled={converting}
                      onClick={() => void convertSource()}
                    >
                      {converting ? (
                        <>
                          <LoaderCircle
                            size={14}
                            className="animate-spin"
                            aria-hidden="true"
                          />{" "}
                          Converting...
                        </>
                      ) : (
                        <>
                          <ArrowDownUp size={14} /> Convert to Excel / CSV
                        </>
                      )}
                    </button>
                    {convertStatus && (
                      <small
                        role={convertStatus.ok ? "status" : "alert"}
                        className={
                          "sow-convert-status " +
                          (convertStatus.ok ? "ok" : "error")
                        }
                      >
                        {convertStatus.ok ? (
                          <CircleCheck size={13} />
                        ) : (
                          <CircleX size={13} />
                        )}
                        {convertStatus.text}
                      </small>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="sow-ems-notice">
                  <span>
                    <Globe size={14} /> Loaded from EMS
                  </span>
                  {!sowProject.project ? (
                    <small>Loading schedules from EMS…</small>
                  ) : !projectFiles.length ? (
                    <small>
                      No schedule loaded yet — upload below or open from EMS
                    </small>
                  ) : (
                    <div
                      className="sow-ems-files"
                      role="group"
                      aria-label="Schedules from EMS"
                    >
                      {projectFiles.map((f, i) => (
                        <label key={i} title={f.fileName}>
                          <input
                            type="checkbox"
                            checked={i === emsIndex}
                            onChange={(e) => {
                              // One schedule at a time; unticking clears it.
                              setEmsIndex(
                                e.target.checked
                                  ? i
                                  : i === emsIndex
                                    ? -1
                                    : emsIndex,
                              );
                              setRunError("");
                            }}
                          />
                          <span>{f.fileName}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <DropZone
                  label="Upload schedule of works"
                  hint="PDF · Excel · Word"
                  icon={<Upload size={19} />}
                  accept={sowScheduleAccept}
                  inputLabel="Upload schedule"
                  onFiles={(files) => selectSource(files[0])}
                />
                <p className="sow-ems-link">
                  or load from{" "}
                  <button
                    type="button"
                    onClick={() =>
                      setEmsNotice(
                        "Opens the EMS document browser to select a loaded schedule",
                      )
                    }
                  >
                    EMS document browser ↗
                  </button>
                </p>
                {emsNotice && (
                  <small role="status" className="sow-ems-message">
                    {emsNotice}
                  </small>
                )}
              </>
            )}
            {fileError && (
              <small role="alert" className="sow-error sow-field-error">
                {fileError}
              </small>
            )}
            <SheetPicker
              sheets={sheets}
              onOpen={() => expand(1)}
              onChange={(selected) => {
                sheets.setSelected(selected);
                setRunError("");
              }}
            />
          </Step>
          <Step
            number={2}
            title="Specification & Drawings"
            stepRef={stepRef(2)}
            hint={
              !supporting && !supportingCount
                ? "Loading…"
                : supportingCount
                  ? supportingCount +
                    (supportingCount === 1 ? " file" : " files")
                  : "optional"
            }
          >
            <p className="sow-ems-note">
              <Globe size={13} />
              <span>
                <strong>EMS:</strong> Spec &amp; drawings are loaded
                automatically when available in the project
              </span>
            </p>
            <div className="sow-project-docs">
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
            {extra.length > 0 && (
              <ul className="sow-upload-list" aria-label="Uploaded files">
                {[
                  ...specs.map((f, i) => ["spec", f, i] as const),
                  ...drawings.map((f, i) => ["dwg", f, i] as const),
                ].map(([kind, f, i]) => (
                  <li key={kind + i}>
                    <b className={kind}>
                      {kind === "dwg" ? "Drawing" : "Spec"}
                    </b>
                    <span title={display(f)}>{display(f)}</span>
                    <button
                      type="button"
                      aria-label={"Remove " + display(f)}
                      onClick={() =>
                        (kind === "dwg" ? setDrawings : setSpecs)((old) =>
                          old.filter((_, n) => n !== i),
                        )
                      }
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <DropZone
              label="+ Specification sections"
              hint="PDF, DOCX — multiple OK"
              icon={<FileText size={17} />}
              accept=".pdf,.docx"
              multiple
              inputLabel="Upload specifications"
              onFiles={(files) => addSupporting(files, "spec")}
            />
            <DropZone
              label="+ Drawing schedules"
              hint="PDF — multiple OK"
              icon={<PencilRuler size={17} />}
              accept=".pdf"
              multiple
              inputLabel="Upload drawing schedules"
              onFiles={(files) => addSupporting(files, "dwg")}
            />
            {uploadError && (
              <small role="alert" className="sow-error sow-field-error">
                {uploadError}
              </small>
            )}
          </Step>
          <Step number={3} title="Project Context" stepRef={stepRef(3)}>
            <label>
              Project Name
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
          <Step number={4} title="Trade Split Options" stepRef={stepRef(4)}>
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
              Include preliminaries section
            </label>
            <label>
              <input
                type="checkbox"
                checked={bw}
                onChange={(e) => setBw(e.target.checked)}
              />
              Include builder&apos;s work items
            </label>
          </Step>
          <Step
            number={5}
            title="Compare Revised Schedule"
            hint="optional"
            stepRef={stepRef(5)}
          >
            <p className="sow-manual">
              Upload a revised schedule issued without tracked changes. AI will
              compare it against the current schedule, highlight new, amended
              and deleted items, and automatically update the trade documents.
            </p>
            <DropZone
              label="Upload revised schedule"
              hint="PDF · Excel"
              icon={<RefreshCw size={17} />}
              accept=".pdf,.xlsx,.xls,.xlsm,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              inputLabel="Revised schedule"
              onFiles={(files) => {
                if (!files.length) return;
                if (files.length > 1)
                  return pickRevision(
                    revision,
                    "Please drop only one revised schedule file.",
                  );
                pickRevision(files[0]);
              }}
            />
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
              disabled={processing}
              onClick={() => void runSplit()}
            >
              {processing ? (
                "Running AI Trade Split…"
              ) : (
                <>
                  <Sparkles size={16} /> Run AI Trade Split
                </>
              )}
            </button>
            {processing ? (
              <small className="sow-run-hint">
                This may take around 2 minutes — please keep this page open.
              </small>
            ) : runError ? (
              <small role="alert" className="sow-error sow-run-hint">
                {runError}
              </small>
            ) : (
              <small className="sow-run-hint">
                AI reads the schedule and identifies trade packages
              </small>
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
          ) : (
            loadingSaved && (
              <SplitProgress
                key="saved"
                label="Loading saved trade split…"
                speed="fast"
                finished={saved.phase === "finishing"}
              />
            )
          )}
          {split && (
            // Kept (hidden) while a split runs or reloads, so the open sheet, document and edits stay, as before.
            <div
              className="sow-results-body"
              style={{
                display: splitRun || loadingSaved ? "none" : "contents",
              }}
            >
              <SplitResults
                jobId={id}
                split={split}
                onNewSplit={newSplit}
                onSplitChange={setSplitOverride}
                revisedFile={revision}
                revisedFileError={revisionError}
                onRevisedFile={pickRevision}
                workbook={workbook}
                runCount={runCount}
                onReload={reloadSaved}
              />
            </div>
          )}
          {!split && !splitRun && !loadingSaved && (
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
