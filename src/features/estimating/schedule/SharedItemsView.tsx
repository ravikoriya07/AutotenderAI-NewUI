import { useEffect, useRef, useState } from "react";
import { Link2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import {
  downloadSowExport,
  fetchSavedSowSplit,
  patchSowAllocations,
  patchSowSharedItem,
  SowRequestError,
  type SowSharedItem,
  type SowSharedTrade,
  type SowSharedTradeUpdate,
  type SowSplit,
  type SowTrade,
} from "@/services/sowService";
import { ApplyNotice, DownloadButton } from "./AllocationControls";
import {
  AddTradeDialog,
  EditSharedDialog,
  PromptDialog,
  type Prompt,
} from "./SharedDialogs";
import type { AllocationEdits } from "./useAllocationEdits";

/** Ids end in a number that grows as cards are made; latest first, as before. */
function sequence(item: SowSharedItem) {
  const match = /(\d+)$/.exec(item.id);
  return match ? Number(match[1]) : -1;
}

const itemName = (item: SowSharedItem) =>
  item.displayName || item.desc || item.ref || "this shared item";

/** A 409, or an error whose message mentions 409, as the old screen checked. */
const isConflict = (err: unknown) =>
  (err instanceof SowRequestError && err.status === 409) ||
  (err instanceof Error && err.message.includes("409"));

/** Applies a shared-item PATCH result: replace, add, or drop the card. */
function withSharedItem(
  split: SowSplit,
  itemId: string,
  next: SowSharedItem | null,
): SowSplit {
  const index = split.sharedItems.findIndex(
    (i) => i.id === itemId || (next?.ref && i.ref === next.ref),
  );
  const items = [...split.sharedItems];
  if (!next) {
    if (index >= 0) items.splice(index, 1);
  } else if (index >= 0) items[index] = next;
  else items.push(next);
  return { ...split, sharedItems: items };
}

export function SharedItemsView({
  jobId,
  split,
  edits,
  onSplitChange,
  onReload,
}: {
  jobId: string;
  split: SowSplit;
  edits: AllocationEdits;
  onSplitChange: (split: SowSplit) => void;
  /** Loads the saved split again with the loading screen, then opens Full Schedule, as before. */
  onReload: () => void;
}) {
  const [prompt, setPrompt] = useState<
    (Prompt & { resolve: (ok: boolean) => void }) | null
  >(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [editing, setEditing] = useState<SowSharedItem | null>(null);
  const [adding, setAdding] = useState<SowSharedItem | null>(null);
  const latest = useRef(split);
  useEffect(() => {
    latest.current = split;
  }, [split]);

  const ask = (p: Prompt) =>
    new Promise<boolean>((resolve) => setPrompt({ ...p, resolve }));
  const tell = (title: string, text: string) =>
    ask({ title, text, confirmText: "OK" });

  /** The trade's catalogue id, or one found by its name. */
  const idOf = (trade: SowSharedTrade) =>
    trade.tradeId ||
    split.trades.find((t) => t.label === trade.trade)?.id ||
    "";

  async function conflict() {
    const ok = await ask({
      title: "Shared Item Updated",
      text: "This shared item has been updated. Would you like to reload the latest schedule?",
      confirmText: "Reload",
      cancelText: "Cancel",
    });
    if (ok) onReload();
  }

  /** Runs one shared-item change at a time, like the old screen. */
  async function run(
    item: SowSharedItem,
    trades: SowSharedTradeUpdate[],
    failTitle: string,
    failText: string,
    success: string,
  ) {
    busyRef.current = true;
    setBusy(true);
    edits.setNotice(null);
    try {
      const next = await patchSowSharedItem(jobId, item.id, {
        trades,
        expected_version: item.version,
      });
      onSplitChange(withSharedItem(latest.current, item.id, next));
      if (success) edits.setNotice({ kind: "success", text: success });
    } catch (err) {
      if (isConflict(err)) await conflict();
      else await tell(failTitle, err instanceof Error ? err.message : failText);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function payload(t: SowSharedTrade, lead: boolean): SowSharedTradeUpdate {
    const entry: SowSharedTradeUpdate = { trade_id: idOf(t) };
    if (lead) entry.lead = true;
    if (t.scope) entry.scope = t.scope;
    if (t.note) entry.note = t.note;
    return entry;
  }

  async function makeLead(item: SowSharedItem, trade: SowSharedTrade) {
    if (busyRef.current) return;
    const target = idOf(trade);
    if (!target)
      return tell(
        "Cannot change lead trade",
        "This trade cannot be made lead because its trade id is missing.",
      );
    const name = trade.trade || "Trade";
    const ok = await ask({
      title: "Set as lead trade?",
      text: `Make ${name} the lead trade for ${itemName(item)}?`,
      confirmText: "Make Lead",
      cancelText: "Cancel",
    });
    if (!ok) return;
    const trades = item.trades
      .map((t) => payload(t, idOf(t) === target))
      .filter((t) => t.trade_id);
    if (!trades.some((t) => t.trade_id === target))
      return tell(
        "Cannot change lead trade",
        "The selected trade could not be found in this shared item.",
      );
    await run(
      item,
      trades,
      "Could not change lead trade",
      "Could not change the lead trade.",
      `${name} is now the lead trade.`,
    );
  }

  async function remove(item: SowSharedItem, trade: SowSharedTrade) {
    if (busyRef.current) return;
    if (!idOf(trade))
      return tell(
        "Cannot remove trade",
        "This trade cannot be removed because its id is missing.",
      );
    const rest = item.trades.filter((t) => t !== trade);
    const remaining = rest
      .map((t) => payload(t, t.lead))
      .filter((t) => t.trade_id);
    let nextLead = "";
    if (remaining.length && !remaining.some((t) => t.lead)) {
      remaining[0].lead = true;
      nextLead =
        rest.find((t) => idOf(t) === remaining[0].trade_id)?.trade ||
        "the next trade";
    }
    const name = trade.trade || "Trade";
    const ok = await ask({
      title: "Remove trade?",
      text:
        trade.lead && nextLead
          ? `Remove ${name} from ${itemName(item)}? ${nextLead} will become the new lead trade.`
          : `Remove ${name} from ${itemName(item)}?`,
      confirmText: "Remove",
      cancelText: "Cancel",
      danger: true,
    });
    if (!ok) return;
    await run(
      item,
      remaining,
      "Could not remove trade",
      "Could not remove this trade.",
      trade.lead && nextLead
        ? `${name} removed. ${nextLead} is now the lead trade.`
        : `${name} removed.`,
    );
  }

  async function addTrade(
    item: SowSharedItem,
    trade: SowTrade,
    scope: string,
    note: string,
  ): Promise<string> {
    if (busyRef.current) return "";
    if (item.trades.some((t) => !idOf(t))) {
      await tell("Cannot add trade", "An attached trade is missing its id.");
      return "";
    }
    const added: SowSharedTradeUpdate = { trade_id: trade.id, scope };
    if (note) added.note = note;
    const trades = [...item.trades.map((t) => payload(t, t.lead)), added];
    busyRef.current = true;
    edits.setNotice(null);
    try {
      const next = await patchSowSharedItem(jobId, item.id, {
        trades,
        expected_version: item.version,
      });
      setAdding(null);
      onSplitChange(withSharedItem(latest.current, item.id, next));
      return "";
    } catch (err) {
      if (isConflict(err)) {
        setAdding(null);
        busyRef.current = false;
        await conflict();
        return "";
      }
      // As before, a popup; the form opens again for another try.
      await tell(
        "Could not add trade",
        err instanceof Error && err.message
          ? err.message
          : "Could not add this trade.",
      );
      return "";
    } finally {
      busyRef.current = false;
    }
  }

  function openEdit(item: SowSharedItem) {
    if (!item.itemKey)
      return edits.setNotice({
        kind: "error",
        text: "This shared item cannot be edited because its line key is missing.",
      });
    if (edits.pending > 0)
      return edits.setNotice({
        kind: "warning",
        text: "Apply or discard the pending Full Schedule changes first.",
      });
    edits.setNotice(null);
    setEditing(item);
  }

  /** The saved line for the item being edited. */
  const line = editing
    ? split.sheets
        .flatMap((s) => s.items)
        .find((row) => row.itemKey === editing.itemKey)
    : undefined;
  const leadTrade = editing?.trades.find((t) => t.lead);

  async function saveEdit(request: {
    changes?: Record<string, string>;
    overarching_changes?: Record<string, string>;
  }): Promise<string> {
    try {
      const saved = await patchSowAllocations(jobId, request);
      if (saved.notFound.length)
        return "This line was not found in the schedule. Reload the page and try again.";
      // Reload from GET /sow/split, as Apply changes does; fall back to the save response.
      const next =
        (await fetchSavedSowSplit(jobId).catch(() => null)) ?? saved.split;
      if (!next) return "Allocation update did not return valid split data.";
      setEditing(null);
      onSplitChange(next);
      edits.setNotice({ kind: "success", text: "Shared item updated." });
      return "";
    } catch (err) {
      return err instanceof Error && err.message
        ? err.message
        : "Could not save the change.";
    }
  }

  const items = [...split.sharedItems].sort(
    (a, b) => sequence(b) - sequence(a),
  );
  const count = split.sharedItems.length;

  return (
    <div className="sow-content sow-shared-view">
      <div className="sow-list-heading">
        <h3>
          Shared Items
          <small className="sow-list-count">
            {count} shared item{count === 1 ? "" : "s"} across trades
          </small>
        </h3>
        {count > 0 ? (
          <DownloadButton
            label="Export Schedule"
            edits={edits}
            run={() => downloadSowExport(jobId, "shared")}
          />
        ) : (
          <button disabled>Export Schedule</button>
        )}
      </div>
      <div className="sow-shared-legend">
        <span className="lead">Lead trade</span>
        <span className="supporting">Supporting trade</span>
      </div>
      <ApplyNotice edits={edits} />
      <div className="sow-shared-list">
        {!count ? (
          <div className="sow-empty-state">
            <Link2 size={22} />
            <strong>No shared items identified</strong>
            <small>
              Items spanning multiple trades will appear here after a successful
              trade split.
            </small>
          </div>
        ) : (
          items.map((item) => {
            const title = item.desc || item.displayName;
            return (
              <article
                key={item.id || item.ref}
                className="sow-shared-card"
                aria-label={"Shared item " + item.ref}
              >
                <header>
                  <span className="sow-shared-ref">{item.ref}</span>
                  <div>
                    <strong title={title}>{title}</strong>
                    {item.displayName && item.displayName !== title && (
                      <small>{item.displayName}</small>
                    )}
                    <div className="sow-shared-chips">
                      <span className="count">
                        {item.trades.length} trade
                        {item.trades.length === 1 ? "" : "s"}
                      </span>
                      {item.trades.map((t, i) => (
                        <span key={i}>
                          {t.lead && (
                            <Star
                              size={11}
                              className="star"
                              aria-label="Lead"
                            />
                          )}
                          {t.trade}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!item.itemKey}
                    title={
                      item.itemKey
                        ? "Change the trade and overarching trade for this item"
                        : "Cannot edit: this line has no item key"
                    }
                    aria-label="Edit trade and overarching trade"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    title="Add a supporting trade to this item"
                    onClick={() => setAdding(item)}
                  >
                    Add trade
                  </button>
                </header>
                {item.trades.map((t, i) => (
                  <section
                    key={i}
                    className={"sow-shared-trade" + (t.lead ? " lead" : "")}
                  >
                    <div className="sow-shared-trade-head">
                      <span className="sow-shared-role">
                        {t.lead ? "★ LEAD" : "SUPPORTING"}
                      </span>
                      <strong>{t.trade}</strong>
                      {t.nbs && <code>{t.nbs}</code>}
                      <span className="sow-shared-actions">
                        {!t.lead && (
                          <button
                            type="button"
                            disabled={busy}
                            title="Make lead trade"
                            aria-label={`Make ${t.trade} the lead trade`}
                            onClick={() => void makeLead(item, t)}
                          >
                            <Star size={12} /> Make lead
                          </button>
                        )}
                        <button
                          type="button"
                          className="sow-shared-delete"
                          disabled={busy}
                          title="Remove"
                          aria-label={`Remove ${t.trade}`}
                          onClick={() => void remove(item, t)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </span>
                    </div>
                    <p className="sow-shared-scope">
                      <strong>Scope: </strong>
                      {t.scope}
                    </p>
                    {t.note && <p className="sow-shared-note">{t.note}</p>}
                    <input
                      type="text"
                      aria-label={`Coordination note for ${t.trade}`}
                      placeholder="Add coordination note for enquiry email..."
                    />
                  </section>
                ))}
                {!item.trades.length && (
                  <div className="sow-shared-empty">
                    <span>
                      No trades currently assigned. Click <strong>Add</strong>{" "}
                      to attach a trade to this shared item.
                    </span>
                    <button type="button" onClick={() => setAdding(item)}>
                      <Plus size={13} /> Add trade
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
      {editing && (
        <EditSharedDialog
          item={editing}
          trades={split.trades}
          originalTrade={line?.tradeId || (leadTrade ? idOf(leadTrade) : "")}
          originalOverarching={line?.overarchingTrade ?? ""}
          onClose={() => setEditing(null)}
          onSave={saveEdit}
        />
      )}
      {adding && (
        <AddTradeDialog
          item={adding}
          trades={split.trades}
          idOf={idOf}
          onClose={() => setAdding(null)}
          onSave={(trade, scope, note) => addTrade(adding, trade, scope, note)}
        />
      )}
      {prompt && (
        <PromptDialog
          prompt={prompt}
          onDone={(ok) => {
            setPrompt(null);
            prompt.resolve(ok);
          }}
        />
      )}
    </div>
  );
}
