import { useState } from "react";
import {
  ArrowLeft,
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
}) {
  const edits = useAllocationEdits(jobId, split, onSplitChange);
  // A new split opens on Full Schedule, as before.
  const [view, setView] =
    useState<(typeof views)[number]["name"]>("Full Schedule");
  const [sheetName, setSheetName] = useState(split.sheets[0]?.name ?? "");
  const [picked, setPicked] = useState("");
  // Keep the chosen document while it still exists, else the first one.
  const activeId = split.pricingDocuments.some((d) => d.id === picked)
    ? picked
    : (split.pricingDocuments[0]?.id ?? "");
  // A compare result shows until the split is loaded again, which brings its own revision_diff.
  const [compared, setCompared] = useState<{
    split: SowSplit;
    diff: SowRevisionDiff;
  } | null>(null);
  const diff =
    compared?.split === split
      ? compared.diff
      : toRevisionDiff(split.revisionDiff);
  const changes = revisionChangeCount(diff);

  async function compare(): Promise<string> {
    if (!revisedFile) return "Upload a revised schedule (.xlsx) first.";
    onRevisedFile(revisedFile);
    try {
      const next = await submitSowRevision(jobId, revisedFile);
      setCompared({ split, diff: next });
      const found = revisionChangeCount(next);
      edits.setNotice({
        kind: "success",
        text: found
          ? `${found} change${found === 1 ? "" : "s"} found in the revised schedule.`
          : "No changes found in the revised schedule.",
      });
      return "";
    } catch (err) {
      return err instanceof Error && err.message
        ? err.message
        : "Revision compare failed. Please try again.";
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
            {lineItems.toLocaleString("en-GB")} line items across{" "}
            {split.pricingDocuments.length} pricing documents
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
      </div>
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
        />
      ) : view === "Create Workbook" ? (
        <WorkbookView split={split} form={workbook} edits={edits} />
      ) : view === "Revision Diff" ? (
        <RevisionView
          diff={diff}
          file={revisedFile}
          fileError={revisedFileError}
          onFile={onRevisedFile}
          onCompare={compare}
          edits={edits}
        />
      ) : view === "Shared Items" ? (
        <SharedItemsView
          jobId={jobId}
          split={split}
          edits={edits}
          onSplitChange={onSplitChange}
          onReloaded={() => setView("Full Schedule")}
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
