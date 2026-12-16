import {
  ArrowLeft,
  ClipboardList,
  Layers,
  Package,
  PanelLeft,
} from "lucide-react";
import type { SowSplit } from "@/services/sowService";
import { FullScheduleView } from "./FullScheduleView";

export function SplitResults({
  split,
  compact,
  setup,
  onToggleSetup,
  onNewSplit,
}: {
  split: SowSplit;
  onNewSplit: () => void;
  compact: boolean;
  setup: boolean;
  onToggleSetup: () => void;
}) {
  const tradeCount = split.trades.length || split.pricingDocuments.length;
  const lineItems = split.pricingDocuments.reduce(
    (sum, doc) => sum + doc.lineCount,
    0,
  );
  const scheduleItems = split.sheets.reduce(
    (sum, sheet) => sum + sheet.items.length,
    0,
  );
  const metrics = [
    { label: "Line items", value: scheduleItems, icon: ClipboardList },
    { label: "Trade packages", value: tradeCount, icon: Package },
    { label: "Shared items", value: split.sharedItems.length, icon: Layers },
  ];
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
        {!compact && (
          <button
            className="sow-plain"
            aria-expanded={setup}
            aria-controls="sow-inputs"
            onClick={onToggleSetup}
          >
            <PanelLeft size={14} />
            {setup ? "Hide setup" : "Split settings"}
          </button>
        )}
      </div>
      <nav aria-label="Schedule views">
        <button aria-pressed="true">
          <ClipboardList size={15} />
          Full Schedule
        </button>
      </nav>
      <div className="sow-metrics">
        {metrics.map(({ label, value, icon: Icon }) => (
          <span key={label} className="sow-metric is-static">
            <span className="sow-metric-icon">
              <Icon size={17} />
            </span>
            <span className="sow-metric-number">
              {value.toLocaleString("en-GB")}
            </span>
            <span>{label}</span>
          </span>
        ))}
      </div>
      <FullScheduleView split={split} />
    </>
  );
}
