import { BoqCard } from "./BoqCard";
import { DrawingViewer } from "./DrawingViewer";
import type { BoqSession } from "./useBoqSession";

const zooms: [number, string][] = [
  [1, "Fit"],
  [1.6, "160%"],
  [2.4, "240%"],
];

export function InputsTab({ session }: { session: BoqSession }) {
  const { project, state, highlight, showAll, inputsRev } = session;
  const I = state.inputs;
  const rows = project.derivedRows(I);
  const checks = project.checks(I).concat(
    project.observations.map((o) => ({
      id: "obs",
      sev: "warn" as const,
      msg: "Drawing observation: " + o,
    })),
  );
  return (
    <div className="boq-grid2">
      <div>
        <BoqCard title="Drawing – click a highlighted region to see its schedule items">
          <div className="boq-toolbar">
            <label className="boq-small boq-check">
              <input
                type="checkbox"
                checked={showAll}
                onChange={(e) =>
                  e.target.checked
                    ? session.setShowAll(true)
                    : session.highlightEls([])
                }
              />{" "}
              Show all detected regions
            </label>
            <span className="boq-spacer" />
            {zooms.map(([z, l]) => (
              <button
                key={z}
                type="button"
                className="boq-btn small"
                aria-pressed={session.inputsZoom === z}
                onClick={() => session.setInputsZoom(z)}
              >
                {l}
              </button>
            ))}
          </div>
          <DrawingViewer
            project={project}
            sheet={session.inputsSheet}
            onSheet={session.setInputsSheet}
            zoom={session.inputsZoom}
            highlight={highlight}
            showAll={showAll}
            onElement={session.elementClick}
            maxHeight={620}
            label="Drawing"
          />
          <div className="boq-small boq-muted boq-note">
            {project.scaleNote}
          </div>
        </BoqCard>
      </div>
      <div>
        <BoqCard title="Measurement inputs (edit to test the engine)">
          <p className="boq-small boq-muted boq-intro">
            Every quantity in the schedule is calculated from these values in
            code. Change one and the schedule, calc build-ups and validation
            checks update immediately.
          </p>
          <div className="boq-table-wrap">
            <table className="boq-table boq-inputs">
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th className="num">Value</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {project.inputDefs.map((d) => (
                  <tr key={d.k}>
                    <td>
                      {d.l} <span className="boq-muted boq-small">({d.u})</span>
                    </td>
                    <td className="num">
                      <input
                        key={d.k + "-" + inputsRev}
                        type="number"
                        className="boq-field"
                        aria-label={d.l}
                        step={d.step || 0.005}
                        min={0}
                        defaultValue={I[d.k]}
                        onInput={(e) => {
                          const v = parseFloat(e.currentTarget.value);
                          if (!isNaN(v)) session.setInput(d.k, v);
                        }}
                      />
                    </td>
                    <td className="boq-src">{d.src}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="boq-actions">
            <button
              type="button"
              className="boq-btn small"
              onClick={session.restoreInputs}
            >
              Restore drawing values
            </button>
          </div>
        </BoqCard>
        <BoqCard title="Validation checks">
          {checks.map((c, i) => (
            <div key={c.id + i} className={"boq-alert " + c.sev}>
              {c.sev === "ok" ? "✓" : c.sev === "bad" ? "✕" : "!"} {c.msg}
            </div>
          ))}
        </BoqCard>
        <BoqCard title="Derived quantities">
          <table className="boq-table">
            <tbody>
              {rows.length ? (
                rows.map(([l, v, u]) => (
                  <tr key={l}>
                    <td>{l}</td>
                    <td className="num">{Number(v).toFixed(3)}</td>
                    <td>{u}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="boq-muted">No measured quantities.</td>
                </tr>
              )}
            </tbody>
          </table>
        </BoqCard>
      </div>
    </div>
  );
}
