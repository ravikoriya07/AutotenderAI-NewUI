import { useEffect, useRef, type ReactNode } from "react";
import {
  Building2,
  CircleDot,
  DoorOpen,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  PanelsTopLeft,
  ScanSearch,
  Trash2,
  Type,
  X,
  type LucideIcon,
} from "lucide-react";

/** Which tool's options the right panel shows (the live app's `lastToolAction`). */
export type PanelMode =
  | "autoCount"
  | "searchText"
  | "floorArea"
  | "facade"
  | "doorFinder"
  | "wallFinder"
  | "roomFinder";

type ModeMeta = {
  title: string;
  icon: LucideIcon;
  step: string;
  description: string;
  chip: string;
};

// Same titles, hints and descriptions as the live app's panel.
export const PANEL_META: Record<PanelMode, ModeMeta> = {
  autoCount: {
    title: "Auto Count",
    icon: CircleDot,
    step: "Draw a region and Analyze. Use Add Missing Count on the canvas toolbar to box symbols the detector missed.",
    description:
      "Adjust detection sensitivity. Lower confidence finds more matches; higher is stricter.",
    chip: "Symbol options",
  },
  facade: {
    title: "Facade",
    icon: Building2,
    step: "Set confidence, then click Analyze Facade.",
    description:
      "Detect and count windows on a facade section. Draw a region first, then analyze.",
    chip: "Facade options",
  },
  doorFinder: {
    title: "Door Finder",
    icon: DoorOpen,
    step: "Configure options, then click Find Doors.",
    description:
      "Locate all door symbols inside the selected region of the drawing.",
    chip: "Door finder options",
  },
  wallFinder: {
    title: "Wall Finder",
    icon: PanelsTopLeft,
    step: "Configure options, then click Find Walls.",
    description:
      "Detect walls and measure their total length within the selected area.",
    chip: "Wall finder options",
  },
  roomFinder: {
    title: "Room Finder",
    icon: LayoutTemplate,
    step: "Configure options, then click Find Rooms.",
    description:
      "Identify room boundaries and calculate floor areas inside the selected region.",
    chip: "Room finder options",
  },
  searchText: {
    title: "Search Text",
    icon: Type,
    step: "Enter text and click Search.",
    description:
      "Find text labels anywhere in the drawing. Matches are highlighted on the canvas.",
    chip: "Search text options",
  },
  floorArea: {
    title: "Floor Area",
    icon: LayoutGrid,
    step: "Click inside a room on the drawing.",
    description:
      "Click inside a room on the drawing. The boundary is traced and its area computed automatically.",
    chip: "Floor area options",
  },
};

/** The options panel of an analysis tool: hint, options, Analyze / Clear, result. */
export function ToolPanel({
  mode,
  onClose,
  primaryLabel,
  onPrimary,
  primaryDisabled,
  primaryLoading,
  onClear,
  clearDisabled,
  result,
  form,
  after,
  resultStamp,
  children,
}: {
  mode: PanelMode;
  onClose: () => void;
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled: boolean;
  primaryLoading: boolean;
  onClear: () => void;
  clearDisabled: boolean;
  /** The analysis result card; hidden until a run (or a restored one). */
  result?: ReactNode;
  /** "Save this result", below the card (shown with it). */
  form?: ReactNode;
  /** The drawing's saved items, at the bottom of every tool panel (live app). */
  after?: ReactNode;
  /** Changes after each run, to bring the result into view. */
  resultStamp: number;
  children: ReactNode;
}) {
  const meta = PANEL_META[mode];
  const Icon = meta.icon;
  const panelRef = useRef<HTMLElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  // A fresh result goes to the top of the panel, like the live app. Only the
  // panel scrolls, so the page around it never moves.
  useEffect(() => {
    const panel = panelRef.current,
      result = resultRef.current;
    if (!resultStamp || !panel || !result) return;
    const top =
      result.getBoundingClientRect().top -
      panel.getBoundingClientRect().top +
      panel.scrollTop;
    panel.scrollTo({ top, behavior: "smooth" });
  }, [resultStamp]);
  return (
    <aside
      ref={panelRef}
      className="to-saved to-tool-panel"
      role="dialog"
      aria-label={`${meta.title} options`}
    >
      <header>
        <span className="to-panel-icon" aria-hidden>
          <Icon size={14} />
        </span>
        <strong>{meta.title}</strong>
        <button
          type="button"
          aria-label={`Close ${meta.title.toLowerCase()} panel`}
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </header>
      <p className="to-panel-step">
        <b>Next: </b>
        {meta.step}
      </p>
      {meta.description && <p className="to-panel-desc">{meta.description}</p>}
      {children}
      <div className="to-panel-actions">
        <button
          type="button"
          className="to-primary"
          disabled={primaryDisabled}
          onClick={onPrimary}
        >
          {primaryLoading ? (
            <Loader2 size={15} className="to-spin" aria-hidden />
          ) : (
            <ScanSearch size={15} aria-hidden />
          )}
          <span>{primaryLabel}</span>
        </button>
        <button type="button" disabled={clearDisabled} onClick={onClear}>
          <Trash2 size={15} aria-hidden />
          Clear
        </button>
      </div>
      {result && (
        <section
          ref={resultRef}
          className="to-result"
          aria-labelledby="to-result-heading"
        >
          <h4 id="to-result-heading">Analysis result</h4>
          {result}
        </section>
      )}
      {result && form}
      {after}
    </aside>
  );
}

/** One row of the result card. */
export function StatRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="to-stat">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

/**
 * Detection options: the confidence slider (shared by Auto Count, Doors,
 * Facade, Walls and Rooms), plus "Detect rotated symbols" for Auto Count.
 */
export function DetectionOptions({
  rotationInvariant,
  onRotationInvariant,
  confidence,
  onConfidence,
}: {
  rotationInvariant?: boolean;
  /** Only Auto Count passes this. */
  onRotationInvariant?: (v: boolean) => void;
  confidence: number;
  onConfidence: (v: number) => void;
}) {
  return (
    <section className="to-options" aria-labelledby="to-options-heading">
      <h4 id="to-options-heading">Detection options</h4>
      {onRotationInvariant && (
        <label className="to-check">
          <input
            type="checkbox"
            checked={Boolean(rotationInvariant)}
            onChange={(e) => onRotationInvariant(e.target.checked)}
          />
          <span>
            Detect rotated symbols
            <small>Find symbols at any angle, not just upright.</small>
          </span>
        </label>
      )}
      <div className="to-range">
        <label htmlFor="to-confidence">Confidence threshold</label>
        <output htmlFor="to-confidence" aria-live="polite">
          {confidence.toFixed(2)}
        </output>
        <input
          id="to-confidence"
          type="range"
          min={0.1}
          max={0.99}
          step={0.01}
          value={confidence}
          onChange={(e) => onConfidence(Number.parseFloat(e.target.value))}
        />
        <small>More matches</small>
        <small>Stricter match</small>
      </div>
    </section>
  );
}

/** Search Text's options. */
export function SearchTextOptions({
  searchTerm,
  onSearchTerm,
  caseSensitive,
  onCaseSensitive,
  disabled,
  error,
}: {
  searchTerm: string;
  onSearchTerm: (v: string) => void;
  caseSensitive: boolean;
  onCaseSensitive: (v: boolean) => void;
  disabled: boolean;
  error: string | null;
}) {
  return (
    <section className="to-options" aria-labelledby="to-options-heading">
      <h4 id="to-options-heading">Search options</h4>
      <div className="to-field">
        <label htmlFor="to-search-term">
          Search text <span aria-hidden>*</span>
        </label>
        <input
          id="to-search-term"
          value={searchTerm}
          onChange={(e) => onSearchTerm(e.target.value)}
          placeholder="e.g. SOCKET, LIGHT, FD30"
          autoComplete="off"
          required
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "to-search-error" : undefined}
        />
        {error && (
          <p id="to-search-error" className="to-field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <label className="to-check">
        <input
          type="checkbox"
          checked={caseSensitive}
          disabled={disabled}
          onChange={(e) => onCaseSensitive(e.target.checked)}
        />
        <span>Case sensitive</span>
      </label>
    </section>
  );
}

/** A confirm popup in the take-off style (the live app's SweetAlert). */
export function ConfirmDialog({
  title,
  text,
  confirmText,
  onDone,
}: {
  title: string;
  text: string;
  confirmText: string;
  onDone: (ok: boolean) => void;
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
      className="to-dialog"
      aria-labelledby="to-dialog-title"
      aria-describedby="to-dialog-text"
      onCancel={(e) => {
        e.preventDefault();
        onDone(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDone(false);
      }}
    >
      <div>
        <h3 id="to-dialog-title">{title}</h3>
        <p id="to-dialog-text">{text}</p>
        <footer>
          <button type="button" onClick={() => onDone(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="to-danger"
            autoFocus
            onClick={() => onDone(true)}
          >
            {confirmText}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

/** Covers the screen while an analysis runs, like the live app. */
export function BusyOverlay({ text }: { text: string }) {
  return (
    <div className="to-busy" role="status" aria-live="polite" aria-busy="true">
      <div>
        <Loader2 size={26} className="to-spin" aria-hidden />
        <span>{text}</span>
      </div>
    </div>
  );
}
