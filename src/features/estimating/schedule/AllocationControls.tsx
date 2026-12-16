import { useState } from "react";
import { Check, Download, LoaderCircle } from "lucide-react";
import type { SowTrade } from "@/services/sowService";
import {
  isNaTrade,
  overarchingChoices,
  type AllocationEdits,
  type AllocationRow,
} from "./useAllocationEdits";

type Props = {
  row: AllocationRow;
  /** The line's reference, for the screen-reader label. */
  refText: string;
  /** Shown when the saved trade is not in the list. */
  tradeLabel?: string;
  trades: SowTrade[];
  edits: AllocationEdits;
};

/** Overarching trade dropdown, same rules as the old screen. */
export function OverarchingSelect({ row, refText, trades, edits }: Props) {
  const { tradeId, overarching } = edits.rowValues(row);
  const label = "Overarching trade for " + refText;
  if (isNaTrade(tradeId, trades))
    return (
      <select aria-label={label} disabled value="N/A" title="N/A">
        <option value="N/A">N/A</option>
      </select>
    );
  const choices = overarchingChoices(tradeId, trades);
  if (!choices.length)
    return (
      <select aria-label={label} disabled value="">
        <option value="">-</option>
      </select>
    );
  return (
    <select
      aria-label={label}
      value={overarching}
      title={overarching}
      onChange={(e) => edits.changeOverarching(row, e.target.value)}
    >
      {!overarching && (
        <option value="" disabled>
          Select
        </option>
      )}
      {choices.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}

/** Trade allocation dropdown listing every catalogue trade. */
export function TradeSelect({
  row,
  refText,
  tradeLabel,
  trades,
  edits,
}: Props) {
  const { tradeId } = edits.rowValues(row);
  const known = trades.some((t) => t.id === tradeId);
  return (
    <select
      aria-label={"Trade allocation for " + refText}
      className={tradeId === "unallocated" ? "sow-unallocated" : undefined}
      value={tradeId}
      onChange={(e) => edits.changeTrade(row, e.target.value)}
    >
      {!known && (
        <option value={tradeId} hidden>
          {tradeLabel || "-"}
        </option>
      )}
      {trades.map((t) => (
        <option key={t.id} value={t.id}>
          {t.label}
        </option>
      ))}
    </select>
  );
}

/** Discard and Apply changes, enabled while edits are pending. */
export function ChangeButtons({ edits }: { edits: AllocationEdits }) {
  const canChange = edits.pending > 0 && !edits.applying;
  return (
    <>
      <button disabled={!canChange} onClick={edits.discard}>
        Discard
      </button>
      <button
        className="sow-primary"
        disabled={!canChange}
        onClick={() => void edits.apply()}
      >
        {edits.applying ? (
          <>
            <LoaderCircle
              size={13}
              className="animate-spin"
              aria-hidden="true"
            />{" "}
            Applying…
          </>
        ) : (
          <>
            <Check size={13} /> Apply changes
          </>
        )}
      </button>
    </>
  );
}

/** Result of Apply or a download. */
export function ApplyNotice({ edits }: { edits: AllocationEdits }) {
  if (!edits.notice) return null;
  return (
    <p
      className={"sow-apply-notice " + edits.notice.kind}
      role={edits.notice.kind === "error" ? "alert" : "status"}
    >
      <span aria-hidden="true">●</span>
      {edits.notice.text}
    </p>
  );
}

/** A download button that shows Downloading… and reports a failure in the notice. */
export function DownloadButton({
  label,
  edits,
  run,
  className,
}: {
  label: string;
  edits: AllocationEdits;
  run: () => Promise<void>;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  async function click() {
    setBusy(true);
    edits.setNotice(null);
    try {
      await run();
    } catch (err) {
      edits.setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Download failed.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <button className={className} disabled={busy} onClick={() => void click()}>
      {busy ? (
        <>
          <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />{" "}
          Downloading…
        </>
      ) : (
        <>
          <Download size={13} /> {label}
        </>
      )}
    </button>
  );
}
