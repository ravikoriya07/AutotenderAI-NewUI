import { useState } from "react";
import { ArrowLeft, ClipboardList, Layers, Package } from "lucide-react";
import { downloadSowExport, type SowSplit } from "@/services/sowService";
import { DownloadButton } from "./AllocationControls";
import { FullScheduleView } from "./FullScheduleView";
import { SharedItemsView } from "./SharedItemsView";
import { TradeDocumentsView } from "./TradeDocumentsView";
import { useAllocationEdits } from "./useAllocationEdits";

const views = [
  { name: "Full Schedule", icon: ClipboardList },
  { name: "Trade Documents", icon: Package },
  { name: "Shared Items", icon: Layers },
] as const;

export function SplitResults({
  jobId,
  split,
  onNewSplit,
  onSplitChange,
}: {
  jobId: string;
  split: SowSplit;
  onNewSplit: () => void;
  /** Called with the reloaded split after Apply changes. */
  onSplitChange: (split: SowSplit) => void;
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
