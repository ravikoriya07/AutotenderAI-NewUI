import "./estimating-heading.css";
import { ArrowLeft } from "lucide-react";
import { toast } from "@/shared/toast";
import { TenderDocuments } from "../projects/TenderDocuments";
import { ScheduleImport } from "./ScheduleImport";
import { lazy, Suspense, useEffect, useState } from "react";
import { downloadReport } from "../../shared/office";
import {
  readSchedule,
  readWork,
  saveSchedule,
  saveWork,
  makeEnquiries,
  sampleSchedule,
  type Quantity,
  type Work,
} from "./work";
import { ScheduleOfWorksWorkspace } from "./ScheduleOfWorksWorkspace";
import { QuantityTakeoffWorkspace } from "./QuantityTakeoffWorkspace";
import { useRoleAccess } from "../settings/roleAccess";
import { readTenders, projectRows } from "../projects/projectData";
import { PageLoading } from "@/shared/PageLoading";

export const sections = [
  "Schedule of Works",
  "Quantity Takeoff",
  "Enquiry Management",
  "Bill of Quantities",
  "Project Pricing",
  "Submission",
  "Additional Functions",
] as const;
export type Section = (typeof sections)[number];
const ScheduleWorkspace = lazy(() => import("./schedule/ScheduleWorkspace"));
const EnquiryWorkspace = lazy(() => import("./enquiry/EnquiryWorkspace"));
const BoqWorkspace = lazy(() => import("./boq/BoqWorkspace"));
const sowTabs = [
  "Full Schedule",
  "Trade Documents",
  "Shared Items",
  "Revision Diff",
  "Create Workbook",
  "Trade Split",
];
const enquiryTabs = [
  "Project Details",
  "Document Abstraction",
  "Contractor Database",
  "Enquiry Generation",
  "Chasing & Tracking",
  "Quotation Storage",
  "Contractor Selection",
];
const checklist = [
  "Tender documents checked",
  "Price reviewed",
  "Quality response reviewed",
  "Return documents ready",
];
function Tabs({
  items,
  current,
  choose,
}: {
  items: readonly string[];
  current: string;
  choose: (v: string) => void;
}) {
  return (
    <nav
      aria-label="Section views"
      className="mb-5 flex flex-wrap gap-1 border-b border-neutral-200 pb-3"
    >
      {items.map((t) => (
        <button
          type="button"
          key={t}
          aria-pressed={current === t}
          className={current === t ? "action-dark" : "action-secondary"}
          onClick={() => choose(t)}
        >
          {t}
        </button>
      ))}
    </nav>
  );
}
function Fields({
  labels,
  save,
  button,
}: {
  labels: string[];
  save: (values: string[]) => void;
  button: string;
}) {
  return (
    <form
      className="my-4 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const values = labels.map((label) =>
          String(data.get(label) || "").trim(),
        );
        if (values.every(Boolean)) {
          save(values);
          form.reset();
        }
      }}
    >
      {labels.map((label) => (
        <label className="grow text-xs font-semibold" key={label}>
          {label}
          <input required className="field mt-1" name={label} />
        </label>
      ))}
      <button className="action-dark">{button}</button>
    </form>
  );
}
export function EstimatingPanels({
  id,
  title,
  section,
  onBack,
}: {
  id: string;
  title: string;
  section: Section;
  onBack: () => void;
}) {
  const { can } = useRoleAccess();
  const [tab, choose] = useState(
    section === "Schedule of Works" ? sowTabs[0] : enquiryTabs[0],
  );
  const [enquiryView, setEnquiryView] = useState("Project workspace");
  const [feedback, setFeedback] = useState("");
  const [, rerender] = useState(0);
  useEffect(() => {
    const update = (e: Event) => {
      if ((e as CustomEvent).detail === id) rerender((n) => n + 1);
    };
    window.addEventListener("tender-work", update);
    return () => window.removeEventListener("tender-work", update);
  }, [id]);
  const work = readWork(id),
    stored = readSchedule(id);
  const rows = stored.length ? stored : id === "sample-0" ? sampleSchedule : [];
  const tender = readTenders().find((t) => t.id === id),
    project = projectRows().find((t) => t.id === id);
  const update = (fn: (w: Work) => Work) => {
    try {
      saveWork(id, fn);
      setFeedback("");
      toast.success("Saved on this device.");
    } catch {
      setFeedback("");
      toast.error("Could not save. Check available browser storage.");
    }
  };
  const schedule = () => [
    ["Ref", "Description", "Quantity", "Unit", "Trade", "Package"],
    ...rows.map((r) => [
      r.ref,
      r.description,
      r.qty,
      r.unit,
      r.trade,
      r.package,
    ]),
  ];
  const exportQuantities = () =>
    downloadReport(title + " - Quantity takeoff", [
      [title],
      ["Item", "Quantity", "Unit", "Drawing / source"],
      ...work.quantities.map((q) => [q.item, q.quantity, q.unit, q.source]),
    ]);
  const sum = rows.reduce(
    (n, r) =>
      n + (Number(r.qty.replaceAll(",", "")) || 0) * (work.rates[r.ref] || 0),
    0,
  );
  const money = (v: number) =>
    new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "GBP",
    }).format(v);
  const matching = (key: string, changes: Partial<Work["enquiries"][number]>) =>
    update((w) => ({
      ...w,
      enquiries: w.enquiries.map((e) =>
        e.id === key ? { ...e, ...changes } : e,
      ),
    }));
  const trades = [
    ...new Set(rows.map((r) => r.trade).filter((t) => t && t !== "Unassigned")),
  ];
  const doGenerate = (t: string[], recipient = "") => {
    try {
      const n = makeEnquiries(id, title, t, recipient);
      if (n) toast.success(n + " draft enquiries prepared.");
      else
        toast.info(
          "No new enquiries. Check the trade allocation or existing drafts.",
        );
    } catch {
      toast.error("Could not save enquiries.");
    }
  };
  const manualMeasurement = (
    <details className="my-4">
      <summary className="cursor-pointer text-sm font-semibold">
        Manual measurement
      </summary>
      <Fields
        labels={["Item", "Measured quantity", "Unit", "Drawing / page"]}
        button="Save measurement"
        save={([item, raw, unit, source]) => {
          const quantity = Number(raw);
          if (!Number.isFinite(quantity) || quantity <= 0) {
            setFeedback("Enter a positive measurement.");
            return;
          }
          const q: Quantity = { item, quantity, unit, source };
          update((w) => ({ ...w, quantities: [...w.quantities, q] }));
        }}
      />
    </details>
  );
  if (section === "Schedule of Works" && can("viewDocuments"))
    return (
      <Suspense fallback={<PageLoading label="Loading schedule…" />}>
        <ScheduleWorkspace key={id} id={id} title={title} back={onBack} />
      </Suspense>
    );
  if (section === "Bill of Quantities")
    return (
      <Suspense fallback={<PageLoading label="Loading bill of quantities…" />}>
        <BoqWorkspace key={id} title={title} back={onBack} />
      </Suspense>
    );
  if (section === "Quantity Takeoff" && can("viewDocuments"))
    return (
      <QuantityTakeoffWorkspace
        key={id}
        id={id}
        projectName={title}
        onBack={onBack}
      />
    );
  return (
    <section
      className={
        section === "Enquiry Management" ? "est-enquiry" : "card p-5 md:p-7"
      }
    >
      {section === "Enquiry Management" ? (
        (enquiryView === "Project register" || !can("viewDocuments")) && (
          <header className="enquiry-register-head">
            <button
              type="button"
              aria-label="Back to Estimating"
              title="Back to Estimating"
              onClick={onBack}
            >
              <ArrowLeft size={19} />
            </button>
            <div>
              <strong>Enquiry Management</strong>
            </div>
            {can("viewDocuments") && (
              <button
                type="button"
                className="enquiry-return-link"
                onClick={() => setEnquiryView("Project workspace")}
              >
                Return to project
              </button>
            )}
          </header>
        )
      ) : (
        <>
          <button
            type="button"
            className="mb-3 text-sm font-semibold text-neutral-500"
            onClick={onBack}
          >
            ← Estimating
          </button>
          <p className="m-0 text-xs text-neutral-500">{title}</p>
          <h2 className="font-display my-2 text-2xl">{section}</h2>
        </>
      )}
      {section === "Schedule of Works" && (
        <>
          <Tabs items={sowTabs} current={tab} choose={choose} />
          {tab === "Trade Split" ? (
            <ScheduleOfWorksWorkspace
              key={id}
              projectId={id}
              onBack={() => choose("Full Schedule")}
            />
          ) : tab === "Revision Diff" ? (
            <ScheduleImport id={id} rows={rows} />
          ) : tab === "Create Workbook" ? (
            <button
              disabled={!rows.length}
              className="action-dark"
              onClick={() =>
                downloadReport(title + " - Schedule of Works", [
                  [title],
                  ...schedule(),
                ])
              }
            >
              Download Excel workbook
            </button>
          ) : tab === "Trade Documents" ? (
            <div className="space-y-2">
              {trades.length ? (
                trades.map((t) => (
                  <div key={t} className="work-row">
                    <b>{t}</b>
                    <button
                      className="action-secondary"
                      onClick={() =>
                        downloadReport(title + " - " + t, [
                          schedule()[0],
                          ...schedule()
                            .slice(1)
                            .filter((r) => r[4] === t),
                        ])
                      }
                    >
                      Download trade package
                    </button>
                  </div>
                ))
              ) : (
                <p>Add schedule items to create trade documents.</p>
              )}
            </div>
          ) : (
            <>
              {tab === "Full Schedule" && (
                <Fields
                  labels={["Description", "Quantity", "Unit", "Trade"]}
                  button="Add item"
                  save={([description, qty, unit, trade]) => {
                    if (
                      !Number.isFinite(Number(qty.replaceAll(",", ""))) ||
                      Number(qty.replaceAll(",", "")) <= 0
                    ) {
                      setFeedback("Enter a positive numeric quantity.");
                      return;
                    }
                    const ref = "W-" + crypto.randomUUID().slice(0, 8);
                    try {
                      saveSchedule(id, [
                        ...rows,
                        {
                          ref,
                          description,
                          qty,
                          unit,
                          trade,
                          package: trade,
                          confidence: 100,
                        },
                      ]);
                      update((w) => ({
                        ...w,
                        revisions: [
                          ...w.revisions,
                          new Date().toLocaleDateString("en-GB") +
                            " · Added " +
                            ref +
                            " · " +
                            description,
                        ],
                      }));
                    } catch {
                      toast.error("Could not save the schedule.");
                    }
                  }}
                />
              )}
              <div className="overflow-x-auto">
                <table className="work-table">
                  <thead>
                    <tr>
                      {[
                        "Shared",
                        "Ref",
                        "Description",
                        "Quantity",
                        "Unit",
                        "Trade",
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .filter(
                        (r) =>
                          tab !== "Shared Items" || work.shared.includes(r.ref),
                      )
                      .map((r) => (
                        <tr key={r.ref}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={"Share " + r.ref + " across packages"}
                              checked={work.shared.includes(r.ref)}
                              onChange={() =>
                                update((w) => ({
                                  ...w,
                                  shared: w.shared.includes(r.ref)
                                    ? w.shared.filter((k) => k !== r.ref)
                                    : [...w.shared, r.ref],
                                }))
                              }
                            />
                          </td>
                          <td>{r.ref}</td>
                          <td>{r.description}</td>
                          <td>{r.qty}</td>
                          <td>{r.unit}</td>
                          <td>{r.trade}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {(!rows.length ||
                (tab === "Shared Items" && !work.shared.length)) && (
                <p className="text-sm text-neutral-500">
                  {tab === "Shared Items"
                    ? "Select shared items in the full schedule."
                    : "Add the first work item or ask the assistant to prepare a schedule from project documents."}
                </p>
              )}
            </>
          )}
        </>
      )}
      {section === "Quantity Takeoff" && (
        <>
          {!can("viewDocuments") && (
            <button
              className="action-secondary"
              disabled={!work.quantities.length}
              onClick={exportQuantities}
            >
              Export quantities to Excel
            </button>
          )}
          {manualMeasurement}
          {work.quantities
            .filter((q) => !q.trace || !can("viewDocuments"))
            .map((q, i) => (
              <div key={i} className="work-row">
                <strong>{q.item}</strong>
                <span>
                  {q.quantity} {q.unit}
                </span>
                <small>{q.source}</small>
              </div>
            ))}
          {!work.quantities.length && (
            <p className="text-sm text-neutral-500">
              No measurements recorded yet.
            </p>
          )}
        </>
      )}
      {section === "Enquiry Management" && (
        <>
          {enquiryView !== "Project register" && can("viewDocuments") ? (
            <Suspense fallback={<p>Loading enquiry workspace…</p>}>
              <EnquiryWorkspace
                key={id + enquiryView}
                id={id}
                onBack={onBack}
                onView={setEnquiryView}
                summaryVisible={can("viewSummary")}
                example={enquiryView === "Reference example"}
              />
            </Suspense>
          ) : (
            <>
              <Tabs items={enquiryTabs} current={tab} choose={choose} />
              {tab === "Project Details" && (
                <dl>
                  {[
                    ["Client", project?.client],
                    ["Return date", project?.deadline],
                    [
                      "Works description",
                      can("viewSummary") ? project?.scope : "",
                    ],
                  ].map(([k, v]) => (
                    <div key={k} className="work-row">
                      <dt>{k}</dt>
                      <dd>{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {tab === "Document Abstraction" &&
                (can("viewDocuments") ? (
                  <>
                    {tender?.files.length ? (
                      <TenderDocuments tender={tender} />
                    ) : (
                      <p>No tender documents attached.</p>
                    )}
                  </>
                ) : (
                  <p>Document access is required.</p>
                ))}
              {tab === "Contractor Database" && (
                <>
                  {can("viewSuppliers") &&
                    tender?.registers?.suppliers?.map((s) => (
                      <div className="work-row" key={s.id}>
                        <b>{s.name}</b>
                        <span>{s.detail}</span>
                        <span>{s.contact}</span>
                        <button
                          className="action-secondary"
                          onClick={() =>
                            doGenerate(
                              [s.detail || "General works"],
                              s.contact || s.name,
                            )
                          }
                        >
                          Draft enquiry
                        </button>
                      </div>
                    ))}
                  <Fields
                    labels={["Trade", "Contractor / contact"]}
                    button="Prepare enquiry"
                    save={([t, r]) => doGenerate([t], r)}
                  />
                </>
              )}
              {tab === "Enquiry Generation" && (
                <>
                  <button
                    disabled={!trades.length}
                    className="action-dark"
                    onClick={() => doGenerate(trades)}
                  >
                    Prepare enquiries from schedule
                  </button>
                  <Fields
                    labels={["Trade", "Recipient"]}
                    button="Add draft"
                    save={([t, r]) => doGenerate([t], r)}
                  />
                </>
              )}
              {[
                "Enquiry Generation",
                "Chasing & Tracking",
                "Quotation Storage",
                "Contractor Selection",
              ].includes(tab) &&
                (!work.enquiries.length ? (
                  <p>No enquiries for this project yet.</p>
                ) : (
                  work.enquiries.map((e) => (
                    <article
                      key={e.id}
                      className="my-2 rounded-xl border border-neutral-200 p-4"
                    >
                      <b>{e.trade}</b> · {e.recipient || "Recipient to assign"}
                      {tab === "Enquiry Generation" && (
                        <form
                          key={e.recipient + e.body}
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            const f = new FormData(ev.currentTarget);
                            matching(e.id, {
                              body: String(f.get("body")),
                              recipient: String(f.get("to")),
                            });
                          }}
                        >
                          <label>
                            Recipient
                            <input
                              className="field"
                              name="to"
                              defaultValue={e.recipient}
                            />
                          </label>
                          <label>
                            Draft
                            <textarea
                              name="body"
                              className="field"
                              rows={4}
                              defaultValue={e.body}
                            />
                          </label>
                          <button className="action-secondary">
                            Save draft
                          </button>
                        </form>
                      )}
                      {tab === "Chasing & Tracking" && (
                        <label className="ml-3">
                          Status{" "}
                          <select
                            className="field w-auto"
                            value={e.status}
                            onChange={(ev) =>
                              matching(e.id, {
                                status: ev.target.value as typeof e.status,
                              })
                            }
                          >
                            {["Draft", "Sent", "Received"].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      {tab === "Quotation Storage" && (
                        <form
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            matching(e.id, {
                              quote: String(
                                new FormData(ev.currentTarget).get("quote"),
                              ),
                              status: "Received",
                            });
                          }}
                        >
                          <label>
                            Quotation amount, reference and notes
                            <textarea
                              className="field"
                              name="quote"
                              required
                              defaultValue={e.quote}
                            />
                          </label>
                          <button className="action-secondary">
                            Save quotation
                          </button>
                        </form>
                      )}
                      {tab === "Contractor Selection" && (
                        <button
                          disabled={!e.quote}
                          className="action-secondary ml-3"
                          onClick={() =>
                            update((w) => ({
                              ...w,
                              selected: { ...w.selected, [e.trade]: e.id },
                            }))
                          }
                        >
                          {work.selected[e.trade] === e.id
                            ? "Selected contractor"
                            : "Select quoted contractor"}
                        </button>
                      )}
                    </article>
                  ))
                ))}
            </>
          )}
        </>
      )}
      {section === "Project Pricing" && (
        <>
          <p className="text-sm">
            Enter unit rates against the current schedule.
          </p>
          {rows.map((r) => (
            <form
              className="work-row"
              key={r.ref}
              onSubmit={(e) => {
                e.preventDefault();
                const value = Number(new FormData(e.currentTarget).get("rate"));
                if (Number.isFinite(value) && value >= 0)
                  update((w) => ({
                    ...w,
                    rates: { ...w.rates, [r.ref]: value },
                  }));
              }}
            >
              <span>
                {r.description} · {r.qty} {r.unit}
              </span>
              <label>
                £ / {r.unit}{" "}
                <input
                  className="field max-w-28"
                  type="number"
                  name="rate"
                  required
                  min="0"
                  step="0.01"
                  defaultValue={work.rates[r.ref]}
                />
              </label>
              <button className="action-secondary">Save rate</button>
            </form>
          ))}
          {!rows.length && <p>Add items in Schedule of Works first.</p>}
          <strong>Priced total {money(sum)}</strong>
        </>
      )}
      {section === "Submission" && (
        <>
          <p>Return date · {project?.deadline || "Unspecified"}</p>
          {checklist.map((c) => (
            <label className="work-row justify-start" key={c}>
              <input
                type="checkbox"
                checked={work.checks.includes(c)}
                onChange={() =>
                  update((w) => ({
                    ...w,
                    checks: w.checks.includes(c)
                      ? w.checks.filter((t) => t !== c)
                      : [...w.checks, c],
                  }))
                }
              />
              {c}
            </label>
          ))}
          <button
            className="action-secondary mt-3"
            onClick={() =>
              downloadReport(
                title + " - Submission",
                [
                  [title],
                  ["Return date", project?.deadline || ""],
                  ["Priced total", sum],
                  ...checklist.map((c) => [
                    c,
                    work.checks.includes(c) ? "Checked" : "Outstanding",
                  ]),
                ],
                "docx",
              )
            }
          >
            Download submission checklist
          </button>
        </>
      )}
      {section === "Additional Functions" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const notes = String(new FormData(e.currentTarget).get("notes"));
            update((w) => ({ ...w, notes }));
          }}
        >
          <label>
            Estimating notes
            <textarea
              className="field"
              rows={6}
              name="notes"
              defaultValue={work.notes}
            />
          </label>
          <button className="action-dark mt-2">Save notes</button>
        </form>
      )}
      {/* Only form checks; save results are toasts. */}
      <p role="alert" className="text-xs text-rose-700">
        {feedback}
      </p>
    </section>
  );
}
