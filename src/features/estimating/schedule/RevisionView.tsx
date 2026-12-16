import { useRef, useState } from "react";
import {
  CircleCheck,
  Download,
  FileSpreadsheet,
  GitCompare,
  LoaderCircle,
  Pencil,
  Upload,
} from "lucide-react";
import type { SowRevisionChange, SowRevisionDiff } from "@/services/sowService";
import { ApplyNotice } from "./AllocationControls";
import type { AllocationEdits } from "./useAllocationEdits";

/** Number of new, amended and deleted lines, for the tab badge. */
export function revisionChangeCount(diff: SowRevisionDiff | null) {
  if (!diff) return 0;
  return diff.summary.new + diff.summary.amended + diff.summary.deleted;
}

const filled = (value: string | null) => value != null && value !== "";

function qtyDelta(before: string | null, after: string | null) {
  const o = parseFloat(before ?? "");
  const n = parseFloat(after ?? "");
  if (isNaN(o) || isNaN(n) || o === n) return "";
  const d = n - o;
  return (d > 0 ? "+" : "") + (Number.isInteger(d) ? d : d.toFixed(2));
}

function qtySummary(c: SowRevisionChange) {
  const parts: string[] = [];
  if (filled(c.currentQty))
    parts.push(c.currentQty + (c.currentUnit ? " " + c.currentUnit : ""));
  if (filled(c.revisedQty))
    parts.push(c.revisedQty + (c.revisedUnit ? " " + c.revisedUnit : ""));
  return parts.length === 2 ? parts[0] + " → " + parts[1] : parts.join(" ");
}

function changeLabel(c: SowRevisionChange) {
  return (
    c.changeTypeLabel ||
    c.changeNotes ||
    (c.kind === "new"
      ? "New item"
      : c.kind === "deleted"
        ? "Deleted"
        : c.kind === "amended"
          ? "Amended"
          : "")
  );
}

/** Same CSV as the old Export Report, built in the browser. */
function exportReport(diff: SowRevisionDiff) {
  const flat = (v: string | null) =>
    (v ?? "").replace(/,/g, " ").replace(/\n/g, " ");
  const lines = [
    "Ref,Trade,Section,Change Type,Change Notes,Current Desc,Current Qty,Current Unit,Revised Desc,Revised Qty,Revised Unit",
  ];
  for (const c of diff.changes) {
    if (c.kind === "unchanged") continue;
    lines.push(
      [
        c.ref,
        c.tradeLabel || c.tradeId,
        c.section,
        c.kind,
        c.changeNotes.replace(/,/g, " "),
        flat(c.currentDesc),
        c.currentQty ?? "",
        c.currentUnit ?? "",
        flat(c.revisedDesc),
        c.revisedQty ?? "",
        c.revisedUnit ?? "",
      ].join(","),
    );
  }
  const url = URL.createObjectURL(
    new Blob([lines.join("\n")], { type: "text/csv" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "Revision_Changes" +
    (diff.revisionRef ? "_" + diff.revisionRef : "") +
    ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function fileMeta(file: File) {
  const kb = Math.round(file.size / 1024);
  return (kb > 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB") + " · XLSX";
}

const groups = [
  { kind: "new", label: "New" },
  { kind: "amended", label: "Amended" },
  { kind: "deleted", label: "Deleted" },
] as const;

function ChangeCard({ change: c }: { change: SowRevisionChange }) {
  const meta = [c.tradeLabel || c.tradeId, c.section].filter(Boolean);
  const qty = qtySummary(c);
  const delta = qtyDelta(c.currentQty, c.revisedQty);
  return (
    <article className={"sow-rev-change " + c.kind}>
      <header>
        <span className="sow-shared-ref">{c.ref || "—"}</span>
        <span className="sow-rev-label">
          {c.kind === "amended" && <Pencil size={10} aria-hidden="true" />}
          {changeLabel(c)}
        </span>
        {meta.length > 0 && <small>{meta.join(" · ")}</small>}
        {qty && <b>{qty}</b>}
      </header>
      {c.kind === "new" && (
        <div className="sow-rev-body">
          <p>{c.revisedDesc ?? ""}</p>
          {filled(c.revisedQty) && (
            <span className="sow-rev-qty">
              {c.revisedQty} {c.revisedUnit ?? ""}
            </span>
          )}
        </div>
      )}
      {c.kind === "deleted" && (
        <div className="sow-rev-body">
          <p>
            <del>{c.currentDesc ?? ""}</del>
          </p>
          {filled(c.currentQty) && (
            <span className="sow-rev-qty">
              <del>
                {c.currentQty} {c.currentUnit ?? ""}
              </del>
            </span>
          )}
        </div>
      )}
      {c.kind === "amended" && (
        <div className="sow-rev-compare">
          <div>
            <h5>Rev A — Original</h5>
            <p>{c.currentDesc || "—"}</p>
            {filled(c.currentQty) && (
              <span className="sow-rev-qty">
                {c.currentQty} {c.currentUnit ?? ""}
              </span>
            )}
          </div>
          <div>
            <h5>Rev B — Revised</h5>
            <p>{c.revisedDesc || "—"}</p>
            {filled(c.revisedQty) && (
              <span className="sow-rev-qty">
                {c.revisedQty} {c.revisedUnit ?? ""}
                {delta && <em> {delta}</em>}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function RevisionView({
  diff,
  file,
  fileError,
  onFile,
  comparing,
  onCompare,
  edits,
}: {
  diff: SowRevisionDiff | null;
  file?: File;
  fileError: string;
  /** Sets or clears the revised schedule, shared with sidebar step 5. */
  onFile: (file: File | undefined, error?: string) => void;
  /** True while POST /sow/revision runs; kept by SplitResults across tab changes. */
  comparing: boolean;
  /** Runs POST /sow/revision; errors show under the file. */
  onCompare: () => void;
  edits: AllocationEdits;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const title =
    diff?.revisionTitle ||
    (diff?.revisionRef
      ? "Revision " + diff.revisionRef
      : "Revision Comparison");

  return (
    <div className="sow-content sow-revision-view">
      <section className="sow-rev-upload" aria-label="Revised schedule">
        <h4>
          <GitCompare size={14} /> Revised Schedule
        </h4>
        {file ? (
          <div className="sow-rev-pill">
            <FileSpreadsheet size={15} />
            <strong>{file.name}</strong>
            <small>{fileMeta(file)}</small>
            <button
              type="button"
              disabled={comparing}
              onClick={() => onFile(undefined)}
            >
              change
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={"sow-rev-drop" + (dragging ? " is-over" : "")}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const files = e.dataTransfer.files;
              if (!files.length) return;
              if (files.length > 1)
                return onFile(
                  undefined,
                  "Please drop only one revised schedule file.",
                );
              onFile(files[0]);
            }}
          >
            <Upload size={18} />
            <strong>Upload revised schedule (.xlsx)</strong>
            <small>Drop here or click to browse</small>
          </button>
        )}
        <input
          ref={input}
          type="file"
          hidden
          aria-label="Revised schedule file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (picked) onFile(picked);
          }}
        />
        <div className="sow-rev-run">
          <button
            type="button"
            className="sow-primary"
            disabled={!file || comparing}
            onClick={onCompare}
          >
            {comparing ? (
              <>
                <LoaderCircle
                  size={13}
                  className="animate-spin"
                  aria-hidden="true"
                />{" "}
                Comparing…
              </>
            ) : (
              <>
                <GitCompare size={13} /> Compare Revision
              </>
            )}
          </button>
          {comparing && <small>Comparing against the current schedule…</small>}
        </div>
        {fileError && (
          <small role="alert" className="sow-error">
            {fileError}
          </small>
        )}
      </section>
      <ApplyNotice edits={edits} />
      <div className="sow-rev-results">
        {!diff ? (
          <div className="sow-empty-state">
            <GitCompare size={22} />
            <strong>No revision comparison yet</strong>
            <small>
              Upload the revised schedule above and press Compare Revision. The
              comparison lists new, amended and deleted items. Trade documents
              are not changed.
            </small>
          </div>
        ) : (
          <>
            <div className="sow-rev-head">
              <div>
                <h3>{title}</h3>
                <small>
                  Compared against the current schedule. Trade documents and the
                  Full Schedule are not changed.
                </small>
              </div>
              {diff.revisionDate && (
                <span className="sow-rev-issued">
                  {(diff.revisionRef || "Rev") + " issued " + diff.revisionDate}
                </span>
              )}
              <button type="button" onClick={() => exportReport(diff)}>
                <Download size={13} /> Export Report
              </button>
            </div>
            <div className="sow-rev-stats">
              <div className="new">
                <b>+ {diff.summary.new}</b>New Items
              </div>
              <div className="amended">
                <b>{diff.summary.amended}</b>Amended
              </div>
              <div className="deleted">
                <b>− {diff.summary.deleted}</b>Deleted
              </div>
              <div className="unchanged">
                <b>≈ {diff.summary.unchanged}</b>Unchanged
              </div>
            </div>
            {groups.map(({ kind, label }) => {
              const items = diff.changes.filter((c) => c.kind === kind);
              if (!items.length) return null;
              return (
                <section
                  key={kind}
                  className={"sow-rev-group " + kind}
                  aria-label={label}
                >
                  <h4>
                    <span>{label}</span>
                    {items.length} item{items.length === 1 ? "" : "s"} changed
                  </h4>
                  {items.map((c, i) => (
                    <ChangeCard key={c.ref + ":" + i} change={c} />
                  ))}
                </section>
              );
            })}
            {!diff.changes.some((c) =>
              ["new", "amended", "deleted"].includes(c.kind),
            ) && (
              <div className="sow-rev-none">
                <CircleCheck size={24} />
                <strong>No changes found</strong>
                <small>
                  The revised schedule appears identical to the current version.
                </small>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
