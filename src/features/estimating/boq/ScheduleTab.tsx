import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { BoqCard } from "./BoqCard";
import { Badge, ConfBar } from "./bits";
import { DrawingViewer } from "./DrawingViewer";
import {
  NRM2_ALL,
  amountOf,
  billTotal,
  buildBills,
  descOf,
  fmtQ,
  isEx,
  issueOpen,
  liveItems,
  money,
  qtyOf,
  statusOf,
} from "./engine";
import { download, printSchedule, scheduleCsv, scheduleJson } from "./exports";
import type { Item, Status } from "./types";
import type { BoqSession, StatusFilter } from "./useBoqSession";

const filters: [StatusFilter, string][] = [
  ["all", "All statuses"],
  ["auto", "Auto"],
  ["needs_review", "Needs review"],
  ["provisional", "Provisional"],
  ["conflict", "Conflict"],
  ["approved", "Approved"],
  ["excluded", "Excluded"],
];

/** Number field that commits on blur or Enter, like a native change event. */
const parseField = (v: string) => (v === "" ? null : parseFloat(v));
const enterBlurs = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter") e.currentTarget.blur();
};

export function ScheduleTab({
  session,
  goReview,
}: {
  session: BoqSession;
  goReview: () => void;
}) {
  const { project, state, view, statusFilter, search, sel, flash } = session;
  const titleRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const { setFlash } = session;

  useEffect(() => {
    if (!flash.length) return;
    const t = setTimeout(() => setFlash([]), 1200);
    return () => clearTimeout(t);
  }, [flash, setFlash]);

  const statusOfItem = (it: Item) => statusOf(project, state, it);
  const q = search.trim().toLowerCase();
  const visible = new Set(
    project.items
      .filter(
        (it) =>
          (statusFilter === "all" || statusOfItem(it) === statusFilter) &&
          (!q ||
            descOf(state, it).toLowerCase().includes(q) ||
            it.id.toLowerCase() === q),
      )
      .map((i) => i.id),
  );
  const bills = buildBills(project, state, view);
  const m = project.meta;
  const openCount = project.items.filter((i) =>
    ["conflict", "needs_review", "provisional"].includes(statusOfItem(i)),
  ).length;

  // KPIs
  const live = liveItems(project, state);
  const kc = (s: Status) => live.filter((i) => statusOfItem(i) === s).length;
  const kpis: [string, string | number][] = [
    ["Items", live.length],
    ["Auto", kc("auto")],
    ["Approved", kc("approved")],
    ["Needs review", kc("needs_review")],
    ["Provisional", kc("provisional")],
    ["Conflicts", kc("conflict")],
    [
      "Mean confidence",
      (
        project.items.reduce((a, i) => a + i.c, 0) / project.items.length
      ).toFixed(2),
    ],
  ];

  // The bill, as rows.
  const rows: ReactNode[] = [];
  for (const b of bills) {
    const vis = b.subs
      .map((g) => ({
        sub: g.sub,
        items: g.items.filter((i) => visible.has(i.id)),
      }))
      .filter((g) => g.items.length);
    if (!vis.length) continue;
    rows.push(
      <tr key={`sp${b.no}`} className="spacer">
        <td colSpan={6} />
      </tr>,
      <tr key={`b${b.no}`} className="bill">
        <td colSpan={6}>
          <div className="bno">BILL No. {b.no}</div>
          <div className="btitle">{b.title}</div>
          <div className="bsub">{b.subtitle}</div>
        </td>
      </tr>,
    );
    for (const g of vis) {
      rows.push(
        <tr key={`h${b.no}-${g.sub}`} className="subh">
          <td />
          <td colSpan={5}>
            <span className="sh">{g.sub}</span>
          </td>
        </tr>,
      );
      for (const it of g.items) {
        const st = statusOfItem(it),
          qq = qtyOf(state, it),
          amt = amountOf(state, it),
          ex = isEx(state, it);
        rows.push(
          <tr
            key={it.id}
            data-id={it.id}
            className={
              "item" + (ex ? " excl" : "") + (sel === it.id ? " sel" : "")
            }
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a,input,button")) return;
              session.selectItem(it.id);
            }}
          >
            <td className="iref">{ex ? "–" : b.refs[it.id]}</td>
            <td>
              <div className="desc">{descOf(state, it)}</div>
              {ex && (
                <div className="boq-small">
                  <i>
                    {it.excluded
                      ? "Not required – " + qq.calc
                      : "Omitted – review decision (" +
                        (it.iss && project.issues[it.iss]
                          ? project.issues[it.iss].title
                          : "") +
                        ")"}
                  </i>
                </div>
              )}
              <div className="meta">
                <Badge status={st} />{" "}
                <span className="boq-small boq-muted">{it.c.toFixed(2)}</span>{" "}
                <span className="boq-refs">
                  {it.spec.map((s) => (
                    <a
                      key={s}
                      role="button"
                      tabIndex={0}
                      onClick={() => session.showSpec(s)}
                    >
                      {s}
                    </a>
                  ))}
                  {it.dwg.map((d) => (
                    <a
                      key={d}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        const r = project.dwg[d];
                        if (r && r.el) session.highlightEls([r.el]);
                      }}
                    >
                      {d}
                    </a>
                  ))}
                </span>{" "}
                <span className="boq-small boq-muted">{it.id}</span>
              </div>
            </td>
            <td
              className={"num" + (flash.includes(it.id) ? " chg" : "")}
              data-q={it.id}
            >
              {ex ? "" : fmtQ(qq.q, it.u)}
            </td>
            <td>{ex ? "" : it.u}</td>
            <td className="num rate">
              {!ex && (
                <input
                  key={project.slug + it.id}
                  className="rate-in"
                  type="number"
                  step={0.01}
                  min={0}
                  aria-label={`Rate for ${it.id}`}
                  defaultValue={state.rates[it.id] ?? ""}
                  onKeyDown={enterBlurs}
                  onBlur={(e) => {
                    const v = parseField(e.currentTarget.value);
                    if (v !== (state.rates[it.id] ?? null))
                      session.setRate(it.id, v == null || isNaN(v) ? null : v);
                  }}
                />
              )}
            </td>
            <td className="num amt" data-amt={it.id}>
              {money(amt)}
            </td>
          </tr>,
        );
      }
    }
    rows.push(
      <tr key={`t${b.no}`} className="btotal">
        <td />
        <td className="lbl" colSpan={4}>
          Bill No. {b.no} – {b.title} – carried to Summary £
        </td>
        <td className="num amt">{money(billTotal(state, b))}</td>
      </tr>,
    );
  }
  if (rows.length) {
    let grand = 0,
      any = false;
    const sum: ReactNode[] = bills.map((b) => {
      const bt = billTotal(state, b);
      if (bt != null) {
        grand += bt;
        any = true;
      }
      return (
        <tr key={`s${b.no}`} className="sumrow">
          <td className="iref">{b.no}</td>
          <td colSpan={4}>
            Bill No. {b.no} – {b.title}
          </td>
          <td className="num amt">{money(bt)}</td>
        </tr>
      );
    });
    const ohpAmt = any && state.ohp != null ? (grand * state.ohp) / 100 : null;
    rows.push(
      <tr key="sum-sp1" className="spacer">
        <td colSpan={6} />
      </tr>,
      <tr key="sum-sp2" className="spacer">
        <td colSpan={6} />
      </tr>,
      <tr key="sum-h" className="bill">
        <td colSpan={6}>
          <div className="bno">SUMMARY</div>
          <div className="btitle">Collection of bills</div>
          <div className="bsub">Totals carried from each bill</div>
        </td>
      </tr>,
      <tr key="sum-sp3" className="spacer">
        <td colSpan={6} />
      </tr>,
      ...sum,
      <tr key="sum-sub" className="subtot">
        <td />
        <td colSpan={4} style={{ textAlign: "right" }}>
          Sub-total of bills £
        </td>
        <td className="num amt">{any ? money(grand) : ""}</td>
      </tr>,
      <tr key="sum-ohp" className="sumrow ohp">
        <td className="iref">{bills.length + 1}</td>
        <td colSpan={4}>
          Contractor&apos;s overheads and profit @{" "}
          <input
            key={project.slug + "-ohp"}
            className="rate-in ohp-in"
            type="number"
            step={0.5}
            min={0}
            aria-label="Overheads and profit %"
            defaultValue={state.ohp ?? ""}
            onKeyDown={enterBlurs}
            onBlur={(e) => {
              const v = parseField(e.currentTarget.value);
              if (v !== state.ohp) session.setOhp(v);
            }}
          />{" "}
          % on sub-total of bills
        </td>
        <td className="num amt">{money(ohpAmt)}</td>
      </tr>,
      <tr key="sum-grand" className="grand">
        <td />
        <td colSpan={4} style={{ textAlign: "right" }}>
          TOTAL (excluding VAT) £
        </td>
        <td className="num amt">{any ? money(grand + (ohpAmt || 0)) : ""}</td>
      </tr>,
    );
  }

  const dl = (k: string, v?: string) =>
    v ? (
      <>
        <dt>{k}</dt>
        <dd>{v}</dd>
      </>
    ) : null;

  return (
    <div className="boq-sched">
      <div className="boq-kpis">
        {kpis.map(([l, v]) => (
          <div className="boq-kpi" key={l}>
            <div className="v">{v}</div>
            <div className="l">{l}</div>
          </div>
        ))}
      </div>
      <div className="boq-grid2 boq-sched-grid">
        <div className="boq-card boq-boqcard">
          <div className="boq-toolbar boq-sched-tools">
            <div className="boq-seg" role="group" aria-label="Group by">
              <button
                type="button"
                aria-pressed={view === "nrm2"}
                onClick={() => session.setView("nrm2")}
              >
                NRM2 work sections
              </button>
              <button
                type="button"
                aria-pressed={view === "trade"}
                onClick={() => session.setView("trade")}
              >
                Trade packages
              </button>
            </div>
            <select
              className="boq-select"
              aria-label="Status"
              value={statusFilter}
              onChange={(e) =>
                session.setStatusFilter(e.target.value as StatusFilter)
              }
            >
              {filters.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <input
              type="text"
              className="boq-field boq-search"
              placeholder="Search description…"
              aria-label="Search description"
              value={search}
              onChange={(e) => session.setSearch(e.target.value)}
            />
            <span className="boq-spacer" />
            <button
              type="button"
              className="boq-btn small"
              onClick={() =>
                titleRef.current &&
                tableRef.current &&
                printSchedule(
                  titleRef.current,
                  tableRef.current,
                  `Schedule of works – ${m.project || ""}`,
                )
              }
            >
              Print / PDF
            </button>
            <button
              type="button"
              className="boq-btn small"
              onClick={() =>
                download(
                  `SoW_${project.slug}_${view}.csv`,
                  scheduleCsv(project, state, view),
                  "text/csv",
                )
              }
            >
              Export CSV
            </button>
            <button
              type="button"
              className="boq-btn small"
              onClick={() =>
                download(
                  `SoW_${project.slug}_${view}.json`,
                  scheduleJson(project, state, view, session.audit),
                  "application/json",
                )
              }
            >
              Export JSON
            </button>
          </div>
          <div className="boq-bill">
            <div className="boq-title" ref={titleRef}>
              <div className="t1">SCHEDULE OF WORKS</div>
              <div className="t2">
                Bill of quantities ·{" "}
                {view === "nrm2"
                  ? "measured in accordance with RICS NRM2, grouped by work section"
                  : "grouped by trade package"}
              </div>
              <dl>
                {dl("Project", m.project)}
                {dl("Address", m.address)}
                {dl("Client", m.client)}
                {dl("Employer", m.employer)}
                {dl("Drawing", m.drawing)}
                {dl("Specification", m.specification)}
                <dt>Status</dt>
                <dd>
                  Draft – generated, subject to review ({openCount} items open)
                </dd>
              </dl>
            </div>
            <table className="boq-sched-table" ref={tableRef}>
              <colgroup>
                <col style={{ width: 56 }} />
                <col />
                <col style={{ width: 70 }} />
                <col style={{ width: 50 }} />
                <col style={{ width: 84 }} />
                <col style={{ width: 96 }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Description</th>
                  <th className="num">Qty</th>
                  <th>Unit</th>
                  <th className="num">Rate £</th>
                  <th className="num">Amount £</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows
                ) : (
                  <tr>
                    <td colSpan={6} className="boq-muted">
                      No items match.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="boq-side">
          <ItemDetail session={session} goReview={goReview} />
          <BoqCard title="Drawing location">
            <DrawingViewer
              project={project}
              sheet={session.locSheet}
              onSheet={session.setLocSheet}
              zoom={2.2}
              highlight={session.highlight}
              onElement={session.elementClick}
              follow
              maxHeight={420}
              label="Drawing location"
            />
          </BoqCard>
        </div>
      </div>
      <BoqCard title="Specification options not selected for this job">
        <p className="boq-small boq-muted boq-intro">
          The Lot 2 spec covers every LAS variant. The module lists clauses it
          deliberately did <b>not</b> turn into items, with the reason, so the
          estimator can see nothing was silently dropped.
        </p>
        <div className="boq-table-wrap">
          <table className="boq-table">
            <thead>
              <tr>
                <th>Spec clause</th>
                <th>Option</th>
                <th>Reason not included</th>
              </tr>
            </thead>
            <tbody>
              {project.notIncluded.length ? (
                project.notIncluded.map(([id, opt, why]) => {
                  const sc = project.spec.find((s) => s.id === id);
                  return (
                    <tr key={id + opt}>
                      <td className="boq-refs">
                        <a
                          role="button"
                          tabIndex={0}
                          onClick={() => session.showSpec(id)}
                        >
                          {id}
                        </a>
                      </td>
                      <td>
                        {sc ? sc.h + " – " : ""}
                        {opt}
                      </td>
                      <td className="boq-small">{why}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={3} className="boq-muted">
                    None.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </BoqCard>
    </div>
  );
}

function ItemDetail({
  session,
  goReview,
}: {
  session: BoqSession;
  goReview: () => void;
}) {
  const { project, state, sel } = session;
  const it = sel ? project.items.find((i) => i.id === sel) : undefined;
  const ovRef = useRef<HTMLInputElement>(null);
  if (!it)
    return (
      <BoqCard title="Item detail" className="boq-detail">
        <div className="boq-muted">
          Select a line to see its build-up, spec clause, drawing location and
          review actions.
        </div>
      </BoqCard>
    );
  const st = statusOf(project, state, it);
  const qq = qtyOf(state, it);
  const ex = isEx(state, it);
  const iss =
    it.iss && project.issues[it.iss] && issueOpen(project, state, it.iss)
      ? project.issues[it.iss]
      : null;
  const decided =
    it.iss && state.issueState[it.iss]?.resolved
      ? state.issueState[it.iss]
      : null;
  const specs = it.spec
    .map((s) => project.spec.find((c) => c.id === s))
    .filter((c) => c !== undefined);
  const refs = it.dwg.filter((d) => project.dwg[d]);
  return (
    <BoqCard
      className="boq-detail"
      title={
        <>
          {it.id} · <Badge status={st} />
        </>
      }
    >
      <dl>
        <dt>NRM2 section</dt>
        <dd>
          {it.s} – {NRM2_ALL[it.s] || project.nrm[it.s] || ""}
        </dd>
        <dt>Trade</dt>
        <dd>{it.tr}</dd>
        <dt>Description</dt>
        <dd>{descOf(state, it)}</dd>
        <dt>Quantity</dt>
        <dd>
          <b>{ex ? "Excluded" : fmtQ(qq.q, it.u) + " " + it.u}</b>
        </dd>
        <dt>Confidence</dt>
        <dd>
          <ConfBar c={it.c} />
        </dd>
      </dl>
      {iss && (
        <div
          className={"boq-alert " + (iss.sev === "conflict" ? "bad" : "warn")}
        >
          <b>{iss.title}</b>
          <br />
          {iss.q}
          <br />
          <a
            className="boq-alert-link"
            role="button"
            tabIndex={0}
            onClick={goReview}
          >
            Resolve in Review queue →
          </a>
        </div>
      )}
      {decided && it.iss && (
        <div className="boq-alert ok">
          <b>{project.issues[it.iss].title}</b>
          <br />
          {decided.label}
        </div>
      )}
      <h4>Build-up</h4>
      <div className="boq-calc">{qq.calc}</div>
      <h4>Specification</h4>
      {specs.length ? (
        specs.map((c) => (
          <div className="boq-clause" key={c.id}>
            <b>
              {c.id} · {c.h}
            </b>
            <br />
            {c.t}
          </div>
        ))
      ) : (
        <span className="boq-muted">–</span>
      )}
      <h4>Drawing references</h4>
      {refs.length ? (
        refs.map((d) => (
          <div className="boq-small" key={d}>
            <span className="boq-pill">{d}</span>
            {project.dwg[d].t}
          </div>
        ))
      ) : (
        <span className="boq-muted boq-small">None – ER/spec only item</span>
      )}
      {!ex && (
        <>
          <h4>Review</h4>
          <div className="boq-toolbar">
            <button
              type="button"
              className="boq-btn small primary"
              onClick={() => session.approve(it.id)}
            >
              Approve
            </button>
            <label className="boq-small">
              Override qty{" "}
              <input
                key={it.id + "-" + qq.q}
                ref={ovRef}
                type="number"
                step={0.01}
                className="boq-field boq-qtyedit"
                defaultValue={qq.q}
              />
            </label>
            <button
              type="button"
              className="boq-btn small"
              onClick={() => {
                const v = parseFloat(ovRef.current?.value ?? "");
                if (!isNaN(v)) session.overrideQty(it.id, v);
              }}
            >
              Apply
            </button>
            <button
              type="button"
              className="boq-btn small"
              onClick={() => session.clearReview(it.id)}
            >
              Clear
            </button>
          </div>
        </>
      )}
    </BoqCard>
  );
}
