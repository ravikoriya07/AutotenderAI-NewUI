import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  FileSpreadsheet,
  GitCompare,
  Layers,
  Package,
} from "lucide-react";
import {
  downloadSowExport,
  submitSowRevision,
  toRevisionDiff,
  type SowRevisionDiff,
  type SowSplit,
} from "@/services/sowService";
import { DownloadButton } from "./AllocationControls";
import { FullScheduleView } from "./FullScheduleView";
import { RevisionView, revisionChangeCount } from "./RevisionView";
import { SharedItemsView } from "./SharedItemsView";
import { TradeDocumentsView } from "./TradeDocumentsView";
import { useAllocationEdits } from "./useAllocationEdits";
import { WorkbookView, type WorkbookForm } from "./WorkbookView";

const views = [
  { name: "Full Schedule", icon: ClipboardList },
  { name: "Trade Documents", icon: Package },
  { name: "Shared Items", icon: Layers },
  { name: "Revision Diff", icon: GitCompare },
  { name: "Create Workbook", icon: FileSpreadsheet },
] as const;

export function SplitResults({
  jobId,
  split,
  onNewSplit,
  onSplitChange,
  revisedFile,
  revisedFileError,
  onRevisedFile,
  workbook,
  runCount,
  onReload,
}: {
  jobId: string;
  split: SowSplit;
  onNewSplit: () => void;
  /** Called with the reloaded split after Apply changes. */
  onSplitChange: (split: SowSplit) => void;
  revisedFile?: File;
  revisedFileError: string;
  onRevisedFile: (file: File | undefined, error?: string) => void;
  /** Create Workbook form, kept by the workspace across split runs. */
  workbook: WorkbookForm;
  /** Goes up each time a split run finishes; the view goes back to Full Schedule, as before. */
  runCount: number;
  /** Loads the saved split again with the loading screen, as the old Reload did. */
  onReload: () => void;
}) {
  const edits = useAllocationEdits(jobId, split, onSplitChange);
  const { setNotice } = edits;
  // A new split opens on Full Schedule, as before.
  const [view, setView] =
    useState<(typeof views)[number]["name"]>("Full Schedule");
  const [sheetName, setSheetName] = useState(split.sheets[0]?.name ?? "");
  const sheetScroll = useRef(0);
  // A new run keeps the open sheet, document and pending edits, and opens Full Schedule.
  const lastRun = useRef(runCount);
  useEffect(() => {
    if (lastRun.current === runCount) return;
    lastRun.current = runCount;
    setView("Full Schedule");
    setNotice(null);
  }, [runCount, setNotice]);
  const [picked, setPicked] = useState("");
  // Keep the chosen document while it still exists, else the first one.
  const activeId = split.pricingDocuments.some((d) => d.id === picked)
    ? picked
    : (split.pricingDocuments[0]?.id ?? "");
  // A compare result shows until the schedule is loaded again, which brings its own
  // revision_diff. Shared-item changes keep the same sheets, so the result stays, as before.
  const [compared, setCompared] = useState<{
    sheets: SowSplit["sheets"];
    diff: SowRevisionDiff;
  } | null>(null);
  const diff =
    compared?.sheets === split.sheets
      ? compared.diff
      : toRevisionDiff(split.revisionDiff);
  const changes = revisionChangeCount(diff);
  const latest = useRef(split);
  useEffect(() => {
    latest.current = split;
  }, [split]);
  // Kept here so leaving the tab mid-compare keeps the button locked, as before.
  const [comparing, setComparing] = useState(false);

  async function compare() {
    if (comparing || !revisedFile) return;
    setComparing(true);
    setNotice(null);
    onRevisedFile(revisedFile);
    try {
      const next = await submitSowRevision(jobId, revisedFile);
      setCompared({ sheets: latest.current.sheets, diff: next });
      setView("Revision Diff");
      const found = revisionChangeCount(next);
      setNotice({
        kind: "success",
        text: found
          ? `${found} change${found === 1 ? "" : "s"} found in the revised schedule.`
          : "No changes found in the revised schedule.",
      });
    } catch (err) {
      onRevisedFile(
        revisedFile,
        err instanceof Error && err.message
          ? err.message
          : "Revision compare failed. Please try again.",
      );
    } finally {
      setComparing(false);
    }
  }

  const tradeCount = split.trades.length || split.pricingDocuments.length;
  const lineItems = split.pricingDocuments.reduce(
    (sum, doc) => sum + doc.lineCount,
    0,
  );
  return (
    <>
      <div className="sow-result-head">
        <div>
          <h3>{tradeCount} trades identified</h3>
          <small>
            {lineItems} line items across {split.pricingDocuments.length}{" "}
            pricing documents
          </small>
        </div>
        <button className="sow-plain" onClick={onNewSplit}>
          <ArrowLeft size={14} />
          New Split
        </button>
        <DownloadButton
          className="sow-plain"
          label="Download All Excel"
          edits={edits}
          run={() => downloadSowExport(jobId, "all")}
        />
        <button
          type="button"
          className="sow-primary"
          onClick={() =>
            edits.setNotice({
              kind: "info",
              text:
                split.trades.length +
                " trade packages ready. Open the EMS and the trades will be available in the Enquiry Generation module.",
            })
          }
        >
          Export to EMS <ArrowRight size={14} />
        </button>
      </div>
      {/* On a narrow screen the tabs become this picker, as in the client design. */}
      <label className="sow-view-picker">
        <span>Schedule view</span>
        <select
          aria-label="Schedule view"
          value={view}
          onChange={(e) => {
            setView(e.target.value as (typeof views)[number]["name"]);
            edits.setNotice(null);
          }}
        >
          {views.map(({ name }) => (
            <option key={name} value={name}>
              {name}
              {name === "Shared Items" && split.sharedItems.length > 0
                ? ` (${split.sharedItems.length})`
                : ""}
              {name === "Revision Diff" && changes > 0
                ? ` (${changes} change${changes === 1 ? "" : "s"})`
                : ""}
            </option>
          ))}
        </select>
      </label>
      <nav aria-label="Schedule views">
        {views.map(({ name, icon: Icon }) => (
          <button
            key={name}
            aria-pressed={view === name}
            onClick={() => {
              setView(name);
              edits.setNotice(null);
            }}
          >
            <Icon size={15} />
            {name}
            {name === "Shared Items" && split.sharedItems.length > 0 && (
              <b className="sow-tab-count">{split.sharedItems.length}</b>
            )}
            {name === "Revision Diff" && changes > 0 && (
              <b className="sow-tab-count revision">
                {changes} change{changes === 1 ? "" : "s"}
              </b>
            )}
          </button>
        ))}
      </nav>
      {view === "Full Schedule" ? (
        <FullScheduleView
          jobId={jobId}
          split={split}
          edits={edits}
          sheetName={sheetName}
          onSheetChange={setSheetName}
          sheetScroll={sheetScroll}
        />
      ) : view === "Create Workbook" ? (
        <WorkbookView split={split} form={workbook} edits={edits} />
      ) : view === "Revision Diff" ? (
        <RevisionView
          diff={diff}
          file={revisedFile}
          fileError={revisedFileError}
          onFile={onRevisedFile}
          comparing={comparing}
          onCompare={() => void compare()}
          edits={edits}
        />
      ) : view === "Shared Items" ? (
        <SharedItemsView
          jobId={jobId}
          split={split}
          edits={edits}
          onSplitChange={onSplitChange}
          onReload={onReload}
        />
      ) : (
        <TradeDocumentsView
          jobId={jobId}
          split={split}
          edits={edits}
          activeId={activeId}
          onSelect={(id) => {
            setPicked(id);
            edits.setNotice(null);
          }}
        />
      )}
    </>
  );
}
