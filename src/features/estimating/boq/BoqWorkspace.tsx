import "./boq.css";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { initialState } from "./engine";
import { EXAMPLE_PROJECT } from "./example";
import { runSelfTests } from "./selfTests";
import { SelfTestsTab } from "./SelfTestsTab";
import { BoqCard } from "./BoqCard";
import type { View } from "./types";

/**
 * Bill of Quantities: drawings and a specification in, an NRM2 schedule of
 * works out. Ported from the client's "Schedule of Works Module" prototype
 * (SoW_Module_Prototype.html); the tabs and their wording follow it.
 */

export type BoqTab =
  "upload" | "inputs" | "schedule" | "review" | "spec" | "tests";

const tabs: { id: BoqTab; label: string }[] = [
  { id: "upload", label: "1 · Upload documents" },
  { id: "inputs", label: "2 · Inputs & measurement" },
  { id: "schedule", label: "3 · Schedule of works" },
  { id: "review", label: "4 · Review queue" },
  { id: "spec", label: "5 · Spec clauses" },
  { id: "tests", label: "6 · Self-tests" },
];

// Shown on a tab that needs a processed project, until one is loaded.
const emptyStates: Partial<Record<BoqTab, string>> = {
  inputs: "Inputs and measurement",
  schedule: "The schedule of works",
  review: "The review queue",
  spec: "Parsed specification clauses",
};

const noProject =
  "No project loaded – upload a drawing and a specification to start";

export default function BoqWorkspace({
  title,
  back,
}: {
  title: string;
  back: () => void;
}) {
  const [tab, setTab] = useState<BoqTab>("upload");
  // Until documents are processed the engine holds the built-in example,
  // as in the prototype, so the self-tests run from the start.
  const [project] = useState(EXAMPLE_PROJECT);
  const [state] = useState(() => initialState(EXAMPLE_PROJECT));
  const view: View = "nrm2";
  const [tests, setTests] = useState(() => runSelfTests(project, state, view));
  // True once documents have been processed into a schedule.
  const ran = false;
  const counts: Partial<Record<BoqTab, string>> = {
    schedule: "0",
    review: "0",
    tests: `${tests.filter((t) => t[3]).length}/${tests.length}`,
  };

  return (
    <section className="boq-module">
      <header className="boq-appbar">
        <button
          className="boq-back"
          type="button"
          aria-label="Back to Estimating"
          title="Back to Estimating"
          onClick={back}
        >
          <ArrowLeft size={19} />
        </button>
        <div className="boq-app-title">
          <h2>Bill of Quantities</h2>
          <span title={title}>{title}</span>
          <small>{noProject}</small>
        </div>
      </header>
      <nav className="boq-tabs" aria-label="Bill of quantities steps">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            className={!ran && emptyStates[id] ? "is-dim" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
            {counts[id] !== undefined && (
              <b className="boq-count">{counts[id]}</b>
            )}
          </button>
        ))}
      </nav>
      <div className="boq-body">
        {!ran && emptyStates[tab] ? (
          <EmptyState what={emptyStates[tab]} go={() => setTab("upload")} />
        ) : tab === "upload" ? (
          <UploadTab />
        ) : tab === "tests" ? (
          <SelfTestsTab
            rows={tests}
            onRun={() => setTests(runSelfTests(project, state, view))}
          />
        ) : null}
      </div>
      <footer className="boq-footer">
        Generated schedules are drafts for QS review. Quantities are calculated
        in code from the measurement inputs; inputs marked “assumed” and
        dimensions read from drawings must be verified on site. NRM2 work
        section allocation should be confirmed by a QS.
      </footer>
    </section>
  );
}

function EmptyState({ what, go }: { what: string; go: () => void }) {
  return (
    <div className="boq-empty">
      <p>
        <b>{what}</b> will appear here once documents have been uploaded and
        processed.
      </p>
      <button type="button" className="boq-btn small" onClick={go}>
        Go to Upload documents
      </button>
    </div>
  );
}

function UploadTab() {
  return (
    <div className="boq-grid2">
      <div>
        <BoqCard title="Upload documents">
          <div className="boq-drop">
            <div className="boq-drop-big">
              Drag drawings and specifications here
            </div>
            <div className="boq-muted boq-small">
              Drawings: PDF (vector or scanned) or images · Specifications: DOCX
              or PDF
              <br />
              DWG / DXF / IFC: export to PDF first
            </div>
          </div>
          <p className="boq-small boq-muted boq-note">
            Processing starts automatically a few seconds after a drawing and a
            specification are both present, and runs in the background. Check
            each file&apos;s role in the list first.
          </p>
        </BoqCard>
      </div>
      <div>
        <BoqCard title="Project documents">
          <div className="boq-table-wrap">
            <table className="boq-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Role</th>
                  <th className="num">Size</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={4} className="boq-muted">
                    No documents yet.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BoqCard>
      </div>
    </div>
  );
}
