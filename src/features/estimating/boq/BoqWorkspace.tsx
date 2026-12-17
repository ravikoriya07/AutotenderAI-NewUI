import "./boq.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { liveItems, reviewCount } from "./engine";
import { SelfTestsTab } from "./SelfTestsTab";
import { UploadTab } from "./UploadTab";
import { InputsTab } from "./InputsTab";
import { ScheduleTab } from "./ScheduleTab";
import { ReviewTab } from "./ReviewTab";
import { SpecTab } from "./SpecTab";
import { useBoqSession } from "./useBoqSession";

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

export default function BoqWorkspace({
  title,
  back,
}: {
  title: string;
  back: () => void;
}) {
  const [tab, setTab] = useState<BoqTab>("upload");
  const navRef = useRef<HTMLElement>(null);
  // On a narrow screen keep the open tab in view in the scrolling tab bar.
  useEffect(() => {
    const nav = navRef.current,
      btn = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!nav || !btn || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({
      left: btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [tab]);
  // Until documents are processed the engine holds the built-in example,
  // as in the prototype, so the self-tests run from the start.
  const session = useBoqSession(setTab);
  const { project, state, tests, ran, bg, toast } = session;
  const counts: Partial<Record<BoqTab, string>> = {
    schedule: ran ? String(liveItems(project, state).length) : "0",
    review: ran ? String(reviewCount(project, state)) : "0",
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
          <small title={session.projSub}>{session.projSub}</small>
        </div>
        {bg && (
          <div
            className={"boq-bg" + (bg.done ? " is-done" : "")}
            role="status"
            aria-live="polite"
          >
            <span className="boq-spin" aria-hidden="true" />
            <span className="boq-bg-text">{bg.text}</span>
            <span className="boq-bar" aria-hidden="true">
              <i style={{ width: bg.pct + "%" }} />
            </span>
          </div>
        )}
      </header>
      <nav
        ref={navRef}
        className="boq-tabs"
        aria-label="Bill of quantities steps"
      >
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
          <UploadTab session={session} goTab={setTab} />
        ) : tab === "schedule" ? (
          <ScheduleTab session={session} goReview={() => setTab("review")} />
        ) : tab === "review" ? (
          <ReviewTab session={session} />
        ) : tab === "spec" ? (
          <SpecTab session={session} />
        ) : tab === "inputs" ? (
          <InputsTab session={session} />
        ) : tab === "tests" ? (
          <SelfTestsTab rows={tests} onRun={session.rerunTests} />
        ) : null}
      </div>
      <footer className="boq-footer">
        Generated schedules are drafts for QS review. Quantities are calculated
        in code from the measurement inputs; inputs marked “assumed” and
        dimensions read from drawings must be verified on site. NRM2 work
        section allocation should be confirmed by a QS.
      </footer>
      {toast && (
        <div className="boq-toast" role="status" key={toast.id}>
          {toast.content}
        </div>
      )}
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
