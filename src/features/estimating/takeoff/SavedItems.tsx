import { ChevronDown, ChevronUp, Download } from "lucide-react";
import { savedKind, type SavedObject } from "./savedObjects";
import { StatRow } from "./TakeoffPanel";

const KIND_LABEL = {
  matches: "Count",
  walls: "Walls",
  rooms: "Rooms",
  floor: "Floor",
  facade: "Facade",
} as const;

const m2 = (v: number | undefined) =>
  v != null && Number.isFinite(v) ? `${v.toFixed(2)} m²` : "—";

/** "Save this result": Object ID and name, then Save this object (live app). */
export function SaveObjectForm({
  objectId,
  objectName,
  onObjectId,
  onObjectName,
  errors,
  onSave,
  disabled,
}: {
  objectId: string;
  objectName: string;
  onObjectId: (v: string) => void;
  onObjectName: (v: string) => void;
  errors: { objectId?: string; objectName?: string };
  onSave: () => void;
  disabled: boolean;
}) {
  return (
    <section className="to-save" aria-labelledby="to-save-heading">
      <h4 id="to-save-heading">Save this result</h4>
      <div className="to-field">
        <label htmlFor="to-object-id">
          Object ID <span>*</span>
        </label>
        <input
          id="to-object-id"
          value={objectId}
          onChange={(e) => onObjectId(e.target.value)}
          placeholder="e.g. ID1"
          autoComplete="off"
          aria-invalid={Boolean(errors.objectId)}
          aria-describedby={errors.objectId ? "to-object-id-error" : undefined}
        />
        {errors.objectId && (
          <p id="to-object-id-error" className="to-field-error" role="alert">
            {errors.objectId}
          </p>
        )}
      </div>
      <div className="to-field">
        <label htmlFor="to-object-name">
          Object name <span>*</span>
        </label>
        <input
          id="to-object-name"
          value={objectName}
          onChange={(e) => onObjectName(e.target.value)}
          placeholder="e.g. Socket"
          autoComplete="off"
          aria-invalid={Boolean(errors.objectName)}
          aria-describedby={
            errors.objectName ? "to-object-name-error" : undefined
          }
        />
        {errors.objectName && (
          <p id="to-object-name-error" className="to-field-error" role="alert">
            {errors.objectName}
          </p>
        )}
      </div>
      <button
        type="button"
        className="to-save-button"
        disabled={disabled}
        onClick={onSave}
      >
        Save this object
      </button>
    </section>
  );
}

/**
 * The drawing's saved items, newest first: tap one to highlight it on the
 * drawing, the chevron shows its figures. Export all as JSON below (live app).
 */
export function SavedList({
  items,
  selected,
  onSelect,
  expanded,
  onExpand,
  onExport,
}: {
  items: SavedObject[];
  selected: string | null;
  onSelect: (id: string) => void;
  expanded: string | null;
  onExpand: (id: string) => void;
  onExport: () => void;
}) {
  const sorted = [...items].sort((a, b) => b.savedAt - a.savedAt);
  return (
    <section className="to-saved-list" aria-labelledby="to-saved-heading">
      <div className="to-saved-list-head">
        <h4 id="to-saved-heading">Saved items</h4>
        <b aria-label={`${items.length} saved`}>{items.length}</b>
      </div>
      {!items.length ? (
        <p className="to-no-items">
          No items saved yet.
          <span>
            Run an analysis and click <strong>Save this object</strong>.
          </span>
        </p>
      ) : (
        <ul>
          {sorted.map((o) => {
            const kind = savedKind(o);
            const open = expanded === o.id;
            return (
              <li key={o.id} data-picked={selected === o.id}>
                <div className="to-saved-row">
                  <button
                    type="button"
                    className="to-entry"
                    aria-pressed={selected === o.id}
                    onClick={() => onSelect(o.id)}
                  >
                    <i>{KIND_LABEL[kind]}</i>
                    <strong>
                      {o.objectId} — {o.objectName}
                    </strong>
                  </button>
                  <button
                    type="button"
                    className="to-expand"
                    aria-label={open ? "Collapse" : "Expand"}
                    aria-expanded={open}
                    onClick={() => onExpand(o.id)}
                  >
                    {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>
                {open && (
                  <div className="to-saved-detail">
                    <div className="to-stats">
                      {kind === "walls" ? (
                        <>
                          <StatRow
                            label="Total wall length"
                            value={
                              o.totalWallLengthM != null
                                ? `${o.totalWallLengthM.toFixed(2)} m`
                                : "—"
                            }
                          />
                          <StatRow label="Total walls" value={o.count} />
                        </>
                      ) : kind === "rooms" ? (
                        <>
                          <StatRow label="Rooms found" value={o.count} />
                          <StatRow
                            label="Total area"
                            value={m2(o.totalAreaM2)}
                          />
                        </>
                      ) : kind === "floor" ? (
                        <>
                          <StatRow label="Regions" value={o.count} />
                          <StatRow
                            label="Total area"
                            value={m2(o.totalAreaM2)}
                          />
                        </>
                      ) : kind === "facade" ? (
                        <StatRow label="Windows" value={o.count} />
                      ) : (
                        <StatRow label="Count" value={o.count} />
                      )}
                    </div>
                    <p>
                      ID: <b>{o.objectId}</b> · Name: <b>{o.objectName}</b>
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="to-export"
        disabled={!items.length}
        onClick={onExport}
      >
        <Download size={15} aria-hidden />
        Export all as JSON
      </button>
    </section>
  );
}
