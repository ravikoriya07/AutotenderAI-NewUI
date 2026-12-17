import { useEffect, useRef, useState } from "react";
import { BoqCard } from "./BoqCard";
import { Badge } from "./bits";
import {
  descOf,
  isEx,
  issueOpen,
  itemRef,
  lowConfidenceItems,
  statusOf,
} from "./engine";
import { download } from "./exports";
import { buildEmail, emailSig, issueDecided, queriedIssues } from "./review";
import type { IssueSide } from "./types";
import type { BoqSession, EmailDraft } from "./useBoqSession";

/** Review queue: conflicts, review issues and low-confidence items. */
export function ReviewTab({ session }: { session: BoqSession }) {
  const { project, state } = session;
  const keys = Object.keys(project.issues);
  const conflicts = keys.filter((k) => project.issues[k].sev === "conflict");
  const reviews = keys.filter((k) => project.issues[k].sev !== "conflict");
  const openConf = conflicts.filter((k) => issueOpen(project, state, k)).length;
  const openRev = reviews.filter((k) => issueOpen(project, state, k)).length;
  const low = lowConfidenceItems(project, state);
  // The option ticked on each open card, until it is confirmed.
  const [choice, setChoice] = useState<Record<string, string>>({});

  const card = (k: string) => (
    <IssueCard
      key={k}
      k={k}
      session={session}
      choice={choice[k]}
      onChoice={(v) => setChoice((c) => ({ ...c, [k]: v }))}
      onDone={() =>
        setChoice((c) => {
          const next = { ...c };
          delete next[k];
          return next;
        })
      }
    />
  );

  return (
    <div className="boq-review">
      <div className="boq-rv-banner">
        <div className={"pill " + (openConf ? "bad" : "okb")}>
          <b>
            {openConf} of {conflicts.length}
          </b>
          conflicts open
          {openConf ? " – pricing blocked" : " – pricing unblocked"}
        </div>
        <div className={"pill " + (openRev ? "warn" : "okb")}>
          <b>
            {openRev} of {reviews.length}
          </b>
          review issues open
        </div>
        <div className="pill">
          <b>{low.length}</b>low-confidence items to check
        </div>
      </div>
      <div className="boq-grid2 boq-rv-grid">
        <div>
          <h3 className="boq-rv-h">
            <span className="dot bad" />
            Conflicts – must be resolved before pricing
          </h3>
          <p className="boq-small boq-muted boq-rv-intro">
            The drawing and specification disagree. Choose which applies; the
            schedule updates with your decision.
          </p>
          {conflicts.map(card)}
          <h3 className="boq-rv-h">
            <span className="dot warn" />
            Review issues – check before pricing
          </h3>
          <p className="boq-small boq-muted boq-rv-intro">
            Assumptions the module made. They don&apos;t block pricing, but
            should be confirmed.
          </p>
          {reviews.map(card)}
          <h3 className="boq-rv-h">
            <span className="dot prov" />
            Low-confidence items
          </h3>
          <p className="boq-small boq-muted boq-rv-intro">
            No specific conflict, but the quantity or extent could not be
            measured with confidence.
          </p>
          <div className="boq-card boq-rv-low">
            <div className="boq-table-wrap">
              <table className="boq-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Description</th>
                    <th>Why</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {low.length ? (
                    low.map((it) => {
                      const st = statusOf(project, state, it);
                      const d = descOf(state, it);
                      return (
                        <tr key={it.id} data-id={it.id}>
                          <td>
                            <button
                              type="button"
                              className="boq-chip"
                              onClick={() => session.openItem(it.id)}
                            >
                              {itemRef(project, state, session.view, it)}
                            </button>
                          </td>
                          <td className="boq-small">
                            {d.slice(0, 90)}
                            {d.length > 90 ? "…" : ""}
                          </td>
                          <td className="boq-small boq-muted">
                            {st === "provisional"
                              ? "Extent not shown on drawing – provisional"
                              : `Confidence ${it.c.toFixed(2)} (below 0.85)`}
                          </td>
                          <td>
                            <Badge status={st} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="boq-btn small"
                              onClick={() => session.approve(it.id)}
                            >
                              Approve
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="boq-muted">
                        None – all checked.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="boq-side">
          <BoqCard title="Send to pricing" className="boq-pushcard">
            <button
              type="button"
              className="boq-btn primary"
              onClick={session.pushToPricing}
            >
              Push approved items to pricing
            </button>
            {session.pushMsg && (
              <div
                className={
                  "boq-small boq-push " +
                  (session.pushMsg.ok ? "tone-ok" : "tone-bad")
                }
                role="status"
              >
                {session.pushMsg.text}
              </div>
            )}
          </BoqCard>
          <BoqCard title="Query email" className="boq-queries">
            <QueryEmail session={session} />
          </BoqCard>
          <BoqCard title="Audit trail" className="boq-auditcard">
            <div className="boq-audit">
              {session.audit.length ? (
                session.audit.map((a, i) => <div key={i}>{a}</div>)
              ) : (
                <span className="boq-muted">No edits yet.</span>
              )}
            </div>
          </BoqCard>
        </div>
      </div>
    </div>
  );
}

function IssueCard({
  k,
  session,
  choice,
  onChoice,
  onDone,
}: {
  k: string;
  session: BoqSession;
  choice?: string;
  onChoice: (v: string) => void;
  onDone: () => void;
}) {
  const { project, state, view } = session;
  const I = project.issues[k],
    D = project.issueDetail[k],
    S = state.issueState[k];
  const conflict = I.sev === "conflict";
  const live = !D.clears?.(state.inputs);
  const resolved = !!S?.resolved || !live;
  const queried = !!S?.query && !S.resolved;
  const cls = resolved
    ? " is-done"
    : queried
      ? " is-queried"
      : conflict
        ? ""
        : " is-rev";
  const [tagCls, tagText] = resolved
    ? ["res", "Resolved"]
    : queried
      ? ["q", "Query raised"]
      : conflict
        ? ["block", "Blocks pricing"]
        : ["chk", "Check"];
  const its = project.items.filter((i) => i.iss === k);
  const picked =
    choice ?? (queried ? D.opts.find((o) => o.query)?.k : D.opts[0]?.k);

  return (
    <div className={"boq-icard" + cls} id={"boq-issue-" + k}>
      <div className="ih">
        <div className="it">{I.title}</div>
        <span className={"tag " + tagCls}>{tagText}</span>
      </div>
      <div className="cmp">
        <Side s={D.a} />
        <div className="vs">vs</div>
        <Side s={D.b} />
      </div>
      <div className="row2">
        <b>Affects bill items</b>
        <div>
          {its.map((i) => (
            <button
              key={i.id}
              type="button"
              className="boq-chip"
              title={descOf(state, i)}
              onClick={() => session.openItem(i.id)}
            >
              {itemRef(project, state, view, i)} ·{" "}
              {descOf(state, i).split(";")[0]}
              {isEx(state, i) ? " (omitted)" : ""}
            </button>
          ))}
        </div>
      </div>
      <div className="row2">
        <b>Currently priced on</b>
        <div>{D.basis}</div>
      </div>
      {resolved ? (
        <div className="decided">
          <span>
            ✓{" "}
            {S?.resolved
              ? S.label
              : "Cleared automatically – the measurement inputs now satisfy this check."}
            {S?.at && <span className="boq-muted boq-small"> · {S.at}</span>}
          </span>
          {S?.resolved && (
            <button
              type="button"
              className="boq-btn small"
              onClick={() => session.undoDecision(k)}
            >
              Undo
            </button>
          )}
        </div>
      ) : (
        <div className="opts" role="radiogroup" aria-label={I.title}>
          {D.opts.map((o) => (
            <label key={o.k}>
              <input
                type="radio"
                name={"boq-opt-" + k}
                value={o.k}
                checked={picked === o.k}
                onChange={() => onChoice(o.k)}
              />{" "}
              {o.lbl}
            </label>
          ))}
          <div className="act">
            <button
              type="button"
              className="boq-btn small primary"
              onClick={() => {
                if (!picked) return;
                session.applyDecision(k, picked);
                onDone();
              }}
            >
              Confirm decision
            </button>
            {queried && (
              <span className="boq-small boq-muted">Query raised {S!.at}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Side({ s }: { s: IssueSide }) {
  return (
    <div className="side">
      <div className="l">{s.lbl}</div>
      <div className="x">{s.txt}</div>
      <div className="boq-small boq-muted">{s.ref ? `ref ${s.ref}` : ""}</div>
    </div>
  );
}

/** Drafted once every issue has a decision and at least one is a query. */
function QueryEmail({ session }: { session: BoqSession }) {
  const { project, state, view, email, setEmail } = session;
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  const all = Object.keys(project.issues);
  const done = all.filter((k) => issueDecided(project, state, k));
  const pending = all.filter((k) => !issueDecided(project, state, k));
  const qk = queriedIssues(project, state);
  const drafting = all.length > 0 && !pending.length && qk.length > 0;
  const sig = drafting ? emailSig(project, state) : "";
  const draft: EmailDraft | null = drafting
    ? email && email.sig === sig
      ? email
      : { sig, ...buildEmail(project, state, view, qk), edited: false }
    : null;

  // A new draft is made each time the email is needed again.
  useEffect(() => {
    if (!drafting && email) setEmail(null);
  }, [drafting, email, setEmail]);
  useEffect(() => setCopied(false), [sig]);

  if (!all.length)
    return (
      <span className="boq-small boq-muted">
        No issues were raised for this job.
      </span>
    );
  if (pending.length)
    return (
      <div className="boq-small">
        <div className="boq-em-count">
          <b>
            {done.length} of {all.length}
          </b>{" "}
          issues decided
        </div>
        <div className="boq-bar2" aria-hidden="true">
          <i
            style={{
              width: Math.round((done.length / all.length) * 100) + "%",
            }}
          />
        </div>
        <p className="boq-muted boq-em-note">
          The email is drafted once every issue has a decision. Choose{" "}
          <b>Raise query</b> on any point you want to put to the surveyor. Still
          to decide:
        </p>
        <ul className="boq-em-list">
          {pending.map((k) => (
            <li key={k}>
              <button
                type="button"
                className="boq-link"
                onClick={() =>
                  document
                    .getElementById("boq-issue-" + k)
                    ?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              >
                {project.issues[k].title}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  if (!draft)
    return (
      <div className="boq-alert ok boq-small">
        All issues are decided and none needs a query, so no email is required.
      </div>
    );

  const edit = (patch: Partial<EmailDraft>) => {
    setCopied(false);
    setEmail({ ...draft, ...patch, edited: true });
  };
  const text = "Subject: " + draft.subject + "\n\n" + draft.body;
  const copy = () => {
    (navigator.clipboard
      ? navigator.clipboard.writeText(text)
      : Promise.reject(new Error("no clipboard"))
    ).then(
      () => {
        setCopied(true);
        session.addAudit(`query email copied (${qk.length} queries)`);
      },
      () => {
        bodyRef.current?.select();
        session.showToast(
          "Copy blocked – the message is selected, press Ctrl/Cmd+C.",
        );
      },
    );
  };

  return (
    <div className="boq-small boq-email">
      <div className="boq-alert ok">
        All {all.length} issues decided · {qk.length}{" "}
        {qk.length === 1 ? "query" : "queries"} drafted below. Edit freely
        before sending.
      </div>
      <label className="boq-muted" htmlFor="boq-em-subj">
        Subject
      </label>
      <input
        id="boq-em-subj"
        type="text"
        className="boq-field"
        value={draft.subject}
        onChange={(e) => edit({ subject: e.target.value })}
      />
      <label className="boq-muted" htmlFor="boq-em-body">
        Message
      </label>
      <textarea
        id="boq-em-body"
        ref={bodyRef}
        className="boq-field"
        value={draft.body}
        onChange={(e) => edit({ body: e.target.value })}
      />
      <div className="boq-em-actions">
        <button type="button" className="boq-btn small primary" onClick={copy}>
          {copied ? "Copied ✓" : "Copy email"}
        </button>
        <button
          type="button"
          className="boq-btn small"
          onClick={() =>
            download(`Queries_${project.slug}.txt`, text, "text/plain")
          }
        >
          Download .txt
        </button>
        {draft.edited && (
          <button
            type="button"
            className="boq-btn small"
            onClick={() => setEmail(null)}
          >
            Reset to generated draft
          </button>
        )}
      </div>
    </div>
  );
}
