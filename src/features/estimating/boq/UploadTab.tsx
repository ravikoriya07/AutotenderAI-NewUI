import { useEffect, useRef, useState } from "react";
import { BoqCard } from "./BoqCard";
import { fmtSize, type BoqSession, type DocRole } from "./useBoqSession";

const roles: [DocRole, string][] = [
  ["drawing", "Drawing"],
  ["spec", "Specification / ERs"],
  ["ignore", "Ignore"],
];

export function UploadTab({
  session,
  goTab,
}: {
  session: BoqSession;
  goTab: (tab: "schedule" | "review") => void;
}) {
  const {
    docs,
    log,
    processing,
    ran,
    ready,
    canProcess,
    addFiles,
    setRole,
    loadExample,
    processDocs,
    clear,
  } = session;
  const input = useRef<HTMLInputElement>(null);
  const logBox = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const box = logBox.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [log]);

  return (
    <div className="boq-grid2">
      <div>
        <BoqCard title="Upload documents">
          <div
            className={"boq-drop" + (over ? " is-over" : "")}
            onDragEnter={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              addFiles([...e.dataTransfer.files]);
            }}
          >
            <div className="boq-drop-big">
              Drag drawings and specifications here
            </div>
            <div className="boq-muted boq-small">
              Drawings: PDF (vector or scanned) or images · Specifications: DOCX
              or PDF
              <br />
              DWG / DXF / IFC: export to PDF first
            </div>
            <div className="boq-or">or</div>
            <button
              type="button"
              className="boq-btn primary"
              onClick={() => input.current?.click()}
            >
              Choose files…
            </button>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.dwg,.dxf,.ifc"
              onChange={(e) => {
                addFiles([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
            <div className="boq-or">or</div>
            <button
              type="button"
              className="boq-btn"
              disabled={processing || ran}
              onClick={loadExample}
            >
              Load example project – 9 Tynan Close
            </button>
          </div>
          <p className="boq-small boq-muted boq-note">
            Processing starts automatically a few seconds after a drawing and a
            specification are both present, and runs in the background. Check
            each file&apos;s role in the list first.
          </p>
          <p className="boq-small boq-note boq-engine">
            <span aria-hidden="true">●</span> Reading engine not available here.
            Processing your own jobs needs the reading service, which is not
            connected yet; the 9 Tynan Close example still works.
          </p>
        </BoqCard>
      </div>
      <div>
        <BoqCard title="Project documents">
          <div className="boq-table-wrap">
            <table className="boq-table boq-docs">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Role</th>
                  <th className="num">Size</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {docs.length ? (
                  docs.map((d, i) => (
                    <tr key={d.name + d.size}>
                      <td className="boq-doc-name">{d.name}</td>
                      <td>
                        {d.readable ? (
                          <select
                            className="boq-select small"
                            aria-label={"Role of " + d.name}
                            value={d.role}
                            disabled={processing || ran}
                            onChange={(e) =>
                              setRole(i, e.target.value as DocRole)
                            }
                          >
                            {roles.map(([v, l]) => (
                              <option key={v} value={v}>
                                {l}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="boq-kind">
                            {d.ext.toUpperCase()}
                          </span>
                        )}
                      </td>
                      <td className="num boq-small">{fmtSize(d.size)}</td>
                      <td
                        className={
                          "boq-small" +
                          (d.status.tone ? " tone-" + d.status.tone : "")
                        }
                      >
                        {d.status.text}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="boq-muted">
                      No documents yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="boq-actions">
            <button
              type="button"
              className="boq-btn small primary"
              disabled={!canProcess}
              onClick={processDocs}
            >
              Process documents
            </button>
            <button type="button" className="boq-btn small" onClick={clear}>
              Clear project
            </button>
          </div>
          <details className="boq-log-wrap">
            <summary>Processing log</summary>
            <div className="boq-log" ref={logBox}>
              {log.map((l, i) => (
                <div key={i}>
                  <span className="t">[{l.time}]</span>{" "}
                  <span className={l.tone}>{l.text}</span>
                </div>
              ))}
            </div>
          </details>
        </BoqCard>
        {ready && (
          <BoqCard title="Schedule ready">
            <div className="boq-small">{ready}</div>
            <div className="boq-actions">
              <button
                type="button"
                className="boq-btn small primary"
                onClick={() => goTab("schedule")}
              >
                Open schedule of works
              </button>
              <button
                type="button"
                className="boq-btn small"
                onClick={() => goTab("review")}
              >
                Open review queue
              </button>
            </div>
          </BoqCard>
        )}
      </div>
    </div>
  );
}
