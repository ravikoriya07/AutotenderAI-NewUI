import { BoqCard } from "./BoqCard";
import type { TestRow } from "./selfTests";

export function SelfTestsTab({
  rows,
  onRun,
}: {
  rows: TestRow[];
  onRun: () => void;
}) {
  return (
    <BoqCard title="Engine self-tests">
      <p className="boq-small boq-muted boq-intro">
        Unit tests for the measurement rules and validators, run in the browser
        against the same functions that build the schedule. Tests use fixed
        inputs, so they pass whatever you type on the Inputs tab.
      </p>
      <button type="button" className="boq-btn primary" onClick={onRun}>
        Run tests
      </button>
      <div className="boq-table-wrap boq-tests">
        <table className="boq-table">
          <thead>
            <tr>
              <th className="boq-test-result">Result</th>
              <th>Test</th>
              <th>Expected</th>
              <th>Got</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, expected, got, pass]) => (
              <tr key={name} className={pass ? "is-pass" : "is-fail"}>
                <td className="boq-test-result">{pass ? "PASS" : "FAIL"}</td>
                <td>{name}</td>
                <td className="boq-small">{expected}</td>
                <td className="boq-small">{got}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BoqCard>
  );
}
