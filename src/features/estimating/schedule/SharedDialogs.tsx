import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, X } from "lucide-react";
import type { SowSharedItem, SowTrade } from "@/services/sowService";
import { isNaTrade, overarchingChoices } from "./useAllocationEdits";

/** A modal in the Schedule of Works dialog style. */
function SowModal({
  title,
  subtitle,
  busy,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  busy?: boolean;
  onClose: () => void;
  children?: ReactNode;
  footer: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => {
      if (node?.open) node.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="sow-docs-dialog sow-form-dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget || busy) return;
        const b = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          onClose();
      }}
    >
      <header>
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </header>
      {children && <div className="sow-form-body">{children}</div>}
      <footer>{footer}</footer>
    </dialog>
  );
}

export type Prompt = {
  title: string;
  text: string;
  /** Confirm button text; a prompt without cancelText only has this button. */
  confirmText: string;
  cancelText?: string;
  danger?: boolean;
};

/** Confirm or message popup, replacing the old screen's SweetAlert dialogs. */
export function PromptDialog({
  prompt,
  onDone,
}: {
  prompt: Prompt;
  onDone: (confirmed: boolean) => void;
}) {
  return (
    <SowModal
      title={prompt.title}
      onClose={() => onDone(false)}
      footer={
        <>
          {prompt.cancelText && (
            <button type="button" onClick={() => onDone(false)}>
              {prompt.cancelText}
            </button>
          )}
          <button
            type="button"
            autoFocus
            className={prompt.danger ? "sow-danger" : "sow-primary"}
            onClick={() => onDone(true)}
          >
            {prompt.confirmText}
          </button>
        </>
      }
    >
      <p className="sow-prompt-text">{prompt.text}</p>
    </SowModal>
  );
}

const itemTitle = (item: SowSharedItem) =>
  (item.ref ? item.ref + " " : "") + (item.desc || "Shared item");

function Saving({ text }: { text: string }) {
  return (
    <p className="sow-form-status" role="status">
      <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
      {text}
    </p>
  );
}

/** Edit shared item: trade and overarching trade in one popup. */
export function EditSharedDialog({
  item,
  trades,
  originalTrade,
  originalOverarching,
  onClose,
  onSave,
}: {
  item: SowSharedItem;
  trades: SowTrade[];
  originalTrade: string;
  originalOverarching: string;
  onClose: () => void;
  /** Saves the request; resolves to an error message, or "" when saved. */
  onSave: (request: {
    changes?: Record<string, string>;
    overarching_changes?: Record<string, string>;
  }) => Promise<string>;
}) {
  const [tradeId, setTradeId] = useState(originalTrade);
  const choices = overarchingChoices(tradeId, trades);
  const na = isNaTrade(tradeId, trades);
  const [picked, setPicked] = useState(originalOverarching);
  const overarching = na ? "N/A" : choices.includes(picked) ? picked : "";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Only the fields that differ from the saved line are sent.
  const request: {
    changes?: Record<string, string>;
    overarching_changes?: Record<string, string>;
  } = {};
  if (tradeId && tradeId !== originalTrade)
    request.changes = { [item.itemKey]: tradeId };
  if (overarching && overarching !== originalOverarching)
    request.overarching_changes = { [item.itemKey]: overarching };
  const canSave =
    !saving && Boolean(request.changes || request.overarching_changes);

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError("");
    const message = await onSave(request);
    if (message) {
      setError(message);
      setSaving(false);
    }
  }

  return (
    <SowModal
      title="Edit shared item"
      subtitle={itemTitle(item)}
      busy={saving}
      onClose={onClose}
      footer={
        <>
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="sow-primary"
            disabled={!canSave}
            onClick={() => void save()}
          >
            Save
          </button>
        </>
      }
    >
      <label>
        Overarching Trade
        {na || !choices.length ? (
          <select disabled value={na ? "N/A" : ""}>
            <option value={na ? "N/A" : ""}>{na ? "N/A" : "-"}</option>
          </select>
        ) : (
          <select
            value={overarching}
            disabled={saving}
            onChange={(e) => setPicked(e.target.value)}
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
        )}
      </label>
      <label>
        Trade Allocation
        <select
          value={tradeId}
          disabled={saving}
          onChange={(e) => {
            setTradeId(e.target.value);
            setPicked("");
          }}
        >
          {!trades.some((t) => t.id === tradeId) && (
            <option value={tradeId} hidden />
          )}
          {trades.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      {saving && <Saving text="Saving…" />}
      {error && (
        <p className="sow-form-error" role="alert">
          {error}
        </p>
      )}
    </SowModal>
  );
}

/** Trades with scope lines that are not on the item yet. */
function addChoices(item: SowSharedItem, trades: SowTrade[], idOf: IdOf) {
  const attached = new Set(item.trades.map(idOf).filter(Boolean));
  return trades.filter(
    (t) =>
      t.id &&
      !t.unallocated &&
      t.id !== "unallocated" &&
      !attached.has(t.id) &&
      scopeRows(t).length > 0,
  );
}

const scopeRows = (trade: SowTrade) =>
  trade.items.filter((row) => row.desc.trim());

type IdOf = (trade: SowSharedItem["trades"][number]) => string;

/** Add trade: pick a trade, one of its lines as scope, and an optional note. */
export function AddTradeDialog({
  item,
  trades,
  idOf,
  onClose,
  onSave,
}: {
  item: SowSharedItem;
  trades: SowTrade[];
  idOf: IdOf;
  onClose: () => void;
  /** Resolves to an error message, or "" when saved. */
  onSave: (trade: SowTrade, scope: string, note: string) => Promise<string>;
}) {
  const choices = addChoices(item, trades, idOf);
  const [tradeIndex, setTradeIndex] = useState("");
  const [scopeIndex, setScopeIndex] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trade: SowTrade | undefined = tradeIndex
    ? choices[Number(tradeIndex)]
    : undefined;
  const rows = trade ? scopeRows(trade) : [];
  const scope = scopeIndex ? (rows[Number(scopeIndex)]?.desc.trim() ?? "") : "";
  const canSave = Boolean(trade && scope) && !saving;

  async function save() {
    if (!canSave || !trade) return;
    setSaving(true);
    setError("");
    const message = await onSave(trade, scope, note.trim());
    // On success the dialog closes; otherwise the form opens again, as before.
    setError(message);
    setSaving(false);
  }

  return (
    <SowModal
      title="Add trade"
      subtitle={itemTitle(item)}
      busy={saving}
      onClose={onClose}
      footer={
        <>
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="sow-primary"
            disabled={!canSave}
            onClick={() => void save()}
          >
            {saving ? (
              <>
                <LoaderCircle
                  size={13}
                  className="animate-spin"
                  aria-hidden="true"
                />{" "}
                Saving…
              </>
            ) : (
              "Save"
            )}
          </button>
        </>
      }
    >
      {!choices.length ? (
        <p className="sow-prompt-text">
          No other trades with scope items are available to add.
        </p>
      ) : (
        <>
          <label>
            Trade
            <select
              value={tradeIndex}
              disabled={saving}
              onChange={(e) => {
                setTradeIndex(e.target.value);
                setScopeIndex("");
              }}
            >
              <option value="" disabled>
                Select a trade
              </option>
              {choices.map((t, i) => (
                <option key={t.id} value={String(i)}>
                  {t.nbs.length ? `${t.label} (${t.nbs.join("/")})` : t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Scope
            <select
              value={scopeIndex}
              disabled={!trade || saving}
              onChange={(e) => setScopeIndex(e.target.value)}
            >
              <option value="" disabled>
                {trade ? "Select a scope" : "Select a trade first"}
              </option>
              {rows.map((row, i) => (
                <option key={i} value={String(i)}>
                  {row.ref ? `${row.ref} — ${row.desc.trim()}` : row.desc}
                </option>
              ))}
            </select>
          </label>
          <label>
            Coordination note
            <input
              type="text"
              placeholder="Optional"
              value={note}
              disabled={saving}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </>
      )}
      {saving && <Saving text="Saving this trade…" />}
      {error && (
        <p className="sow-form-error" role="alert">
          {error}
        </p>
      )}
    </SowModal>
  );
}
