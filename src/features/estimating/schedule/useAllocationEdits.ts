import { useEffect, useRef, useState } from "react";
import { toast } from "@/shared/toast";
import {
  fetchSavedSowSplit,
  patchSowAllocations,
  type SowAllocationsRequest,
  type SowScheduleItem,
  type SowSplit,
  type SowTrade,
} from "@/services/sowService";

type Edits = {
  /** item_key -> trade id */
  trades: Record<string, string>;
  /** item_key -> overarching trade name */
  overarching: Record<string, string>;
  /** item_key -> Shared tick that differs from the saved row */
  shared: Record<string, boolean>;
};

const naIds = /^(N\/A|NA|NOT[_ ]APPLICABLE)$/i;

/** True for the "N/A" trade, which has no overarching trade. Same rule as the old screen. */
export function isNaTrade(tradeId: string, trades: SowTrade[]): boolean {
  const id = tradeId.trim();
  if (!id) return false;
  if (naIds.test(id) || /^(NA|N\/A)[-_]/i.test(id)) return true;
  const trade = trades.find((t) => t.id.trim() === id);
  if (!trade) return false;
  const label = trade.label.trim().toUpperCase();
  return (
    naIds.test(trade.id.trim()) ||
    label === "N/A" ||
    label === "NA" ||
    /^N\/A(\s*[-—–]|$)/.test(label) ||
    label.startsWith("NOT APPLICABLE")
  );
}

/** The saved values of a line that can be reallocated. */
export type AllocationRow = Pick<
  SowScheduleItem,
  "itemKey" | "tradeId" | "overarchingTrade" | "sharedItemId"
>;

const none: Edits = { trades: {}, overarching: {}, shared: {} };

export type ApplyNotice = {
  kind: "success" | "warning" | "error" | "info";
  text: string;
};

/** Shows a Schedule of Works result as a toast; a warning shows as an error. */
export function notifySow({ kind, text }: ApplyNotice) {
  if (kind === "warning") toast.error(text);
  else toast[kind](text);
}

/** Overarching names offered for a trade. */
export function overarchingChoices(
  tradeId: string,
  trades: SowTrade[],
): string[] {
  if (isNaTrade(tradeId, trades)) return ["N/A"];
  return trades.find((t) => t.id === tradeId)?.overarchingTrades ?? [];
}

function without<T>(map: Record<string, T>, key: string) {
  if (!(key in map)) return map;
  const next = { ...map };
  delete next[key];
  return next;
}

/**
 * Pending Full Schedule edits, kept until Apply or Discard, as the old screen did.
 * Apply saves with PATCH /sow/allocations, then reloads GET /sow/split.
 */
export function useAllocationEdits(
  jobId: string,
  split: SowSplit,
  onSplitChange: (split: SowSplit) => void,
) {
  const [edits, setEdits] = useState<Edits>(none);
  const [applying, setApplying] = useState(false);
  const job = useRef(jobId);
  useEffect(() => {
    job.current = jobId;
  }, [jobId]);

  const pending = new Set([
    ...Object.keys(edits.trades),
    ...Object.keys(edits.overarching),
    ...Object.keys(edits.shared),
  ]).size;

  /** The trade and overarching name a row shows, pending edits included. */
  function rowValues(item: AllocationRow) {
    const tradeId = edits.trades[item.itemKey] ?? item.tradeId;
    let overarching = edits.overarching[item.itemKey] ?? item.overarchingTrade;
    if (isNaTrade(tradeId, split.trades)) overarching = "N/A";
    else if (!overarchingChoices(tradeId, split.trades).includes(overarching))
      overarching = "";
    const shared = edits.shared[item.itemKey] ?? Boolean(item.sharedItemId);
    return { tradeId, overarching, shared };
  }

  function sync(item: AllocationRow, tradeId: string, name: string) {
    const key = item.itemKey;
    if (!key) return;
    setEdits((e) => {
      const trades =
        tradeId === item.tradeId
          ? without(e.trades, key)
          : { ...e.trades, [key]: tradeId };
      const keep =
        isNaTrade(tradeId, split.trades) ||
        (tradeId === item.tradeId && (name === item.overarchingTrade || !name));
      const overarching = keep
        ? without(e.overarching, key)
        : { ...e.overarching, [key]: name };
      return { ...e, trades, overarching };
    });
  }

  function changeTrade(item: AllocationRow, tradeId: string) {
    const current = rowValues(item).overarching;
    const choices = overarchingChoices(tradeId, split.trades);
    const name = isNaTrade(tradeId, split.trades)
      ? "N/A"
      : current && choices.includes(current)
        ? current
        : tradeId === item.tradeId &&
            item.overarchingTrade &&
            choices.includes(item.overarchingTrade)
          ? item.overarchingTrade
          : "";
    sync(item, tradeId, name);
  }

  function changeOverarching(item: AllocationRow, name: string) {
    sync(item, rowValues(item).tradeId, name);
  }

  function changeShared(item: AllocationRow, checked: boolean) {
    const key = item.itemKey;
    if (!key) return;
    setEdits((e) => ({
      ...e,
      shared:
        checked === Boolean(item.sharedItemId)
          ? without(e.shared, key)
          : { ...e.shared, [key]: checked },
    }));
  }

  function discard() {
    if (pending) setEdits(none);
  }

  async function apply() {
    const request: SowAllocationsRequest = {};
    const changes = Object.fromEntries(
      Object.entries(edits.trades).filter(([, id]) => id),
    );
    const overarching = Object.fromEntries(
      Object.entries(edits.overarching).filter(
        ([key, name]) =>
          name && !isNaTrade(edits.trades[key] ?? "", split.trades),
      ),
    );
    if (Object.keys(changes).length) request.changes = changes;
    if (Object.keys(overarching).length)
      request.overarching_changes = overarching;
    if (Object.keys(edits.shared).length)
      request.shared_changes = { ...edits.shared };
    const count = pending;
    if (
      !count ||
      applying ||
      (!request.changes &&
        !request.overarching_changes &&
        !request.shared_changes)
    )
      return;
    const requestJob = jobId;
    setApplying(true);
    try {
      const saved = await patchSowAllocations(requestJob, request);
      // Reload so the table shows what the server saved; fall back to the PATCH response.
      const reloaded = await fetchSavedSowSplit(requestJob).catch(() => null);
      if (job.current !== requestJob) return;
      const next = reloaded ?? saved.split;
      if (!next)
        throw new Error("Allocation update did not return valid split data.");
      setEdits(none);
      onSplitChange(next);
      notifySow(
        saved.sharedSaved
          ? {
              kind: "success",
              text:
                count +
                " change" +
                (count === 1 ? "" : "s") +
                " applied successfully.",
            }
          : {
              kind: "warning",
              text: "Trade changes were applied, but the server did not save the Shared ticks. Please try again later.",
            },
      );
    } catch (err) {
      if (job.current !== requestJob) return;
      notifySow({
        kind: "error",
        text:
          err instanceof Error && err.message
            ? err.message
            : "Failed to apply allocation changes.",
      });
    } finally {
      setApplying(false);
    }
  }

  return {
    pending,
    applying,
    notify: notifySow,
    rowValues,
    changeTrade,
    changeOverarching,
    changeShared,
    discard,
    apply,
  };
}

export type AllocationEdits = ReturnType<typeof useAllocationEdits>;
