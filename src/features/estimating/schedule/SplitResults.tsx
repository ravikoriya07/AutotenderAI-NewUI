import { ArrowLeft, ClipboardList } from "lucide-react";
import type { SowSplit } from "@/services/sowService";
import { FullScheduleView } from "./FullScheduleView";
import { useAllocationEdits } from "./useAllocationEdits";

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
      </div>
      <nav aria-label="Schedule views">
        <button aria-pressed="true">
          <ClipboardList size={15} />
          Full Schedule
        </button>
      </nav>
      <FullScheduleView jobId={jobId} split={split} edits={edits} />
    </>
  );
}
