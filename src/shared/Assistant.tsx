import { relevantExcerpts } from "./sourceSearch";
import { toast } from "@/shared/toast";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  FolderClosed,
  LoaderCircle,
  Mail,
  Ruler,
  Sheet,
  Sparkles,
} from "lucide-react";
import "./Assistant.css";
import { ProjectPicker } from "./ProjectPicker";
import {
  projectRows,
  projects,
  readTenders,
} from "../features/projects/projectData";
import { useRoleAccess } from "../features/settings/roleAccess";
import { reportRows, savedSummaryFacts } from "../features/projects/reports";
import {
  readSchedule,
  saveSchedule,
  readWork,
  saveWork,
  makeEnquiries,
  sampleSchedule,
  type ScheduleRow,
  type Quantity,
} from "../features/estimating/work";
import { aiAvailable, askAI, sourceFiles } from "./ai";
import { getSources, getSourceText } from "./sourceStore";
import { downloadReport } from "./office";
type Reply = {
  answer?: string;
  options?: string[];
  schedule?: Partial<ScheduleRow>[];
  quantities?: Quantity[];
  prepareEnquiries?: boolean;
  exportQuantities?: boolean;
};
type Turn = { question: string; answer: string; options: string[] };
const presets = [
  "Export tender summary to Excel",
  "Prepare enquiries from the schedule",
  "Measure floor areas and export to Excel",
];
const quickActions = [
  {
    icon: Sheet,
    title: "Export summary",
    detail: "Tender summary to Excel",
    tone: "green",
  },
  {
    icon: Mail,
    title: "Prepare enquiries",
    detail: "From the schedule of works",
    tone: "blue",
  },
  {
    icon: Ruler,
    title: "Measure floor areas",
    detail: "Export quantities to Excel",
    tone: "violet",
  },
];
export function Assistant({ focus }: { focus: string }) {
  const { can } = useRoleAccess();
  const [selected, pick] = useState(""),
    [prompt, setPrompt] = useState(""),
    [history, setHistory] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [online, setOnline] = useState(false),
    [expanded, expand] = useState(false);
  const [message, setMessage] = useState("");
  const [attachments, attach] = useState<File[]>([]);
  const assistantRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!expanded) return;
    function collapseOutside(event: Event) {
      if (
        event.target instanceof Node &&
        !assistantRef.current?.contains(event.target)
      )
        expand(false);
    }
    document.addEventListener("pointerdown", collapseOutside, true);
    document.addEventListener("focusin", collapseOutside, true);
    return () => {
      document.removeEventListener("pointerdown", collapseOutside, true);
      document.removeEventListener("focusin", collapseOutside, true);
    };
  }, [expanded]);
  const id = focus || selected;
  useEffect(() => {
    void aiAvailable().then(setReady);
  }, []);
  const rows = can("viewProjects") ? projectRows() : [];
  const project = rows.find((p) => p.id === id);
  if (!can("viewProjects")) return null;
  async function run(question: string) {
    if (!question.trim() || busy) return;
    expand(true);
    if (!project) {
      setPrompt(question);
      setMessage("Choose the project for this instruction.");
      return;
    }
    const tender = readTenders().find((t) => t.id === id);
    const sample = projects.find((_, i) => "sample-" + i === id);
    const projectTuple =
      sample ??
      ([
        project.title,
        project.client,
        project.value,
        project.progress,
        project.deadline,
      ] as [string, string, string, number, string]);
    const q = question.toLowerCase(),
      estimate = can("estimate"),
      viewDocs = can("viewDocuments");
    const stored = estimate ? readSchedule(id) : [];
    let schedule = stored.length
      ? stored
      : estimate && id === "sample-0"
        ? sampleSchedule
        : [];
    let quantities = estimate ? readWork(id).quantities : [];
    let response = "",
      options: string[] = [];
    setBusy(true);
    setMessage("");
    setPrompt("");
    try {
      const exportRequest = /excel|xlsx|export|download|word/.test(q);
      const wantsSummary =
        /summar(y|ies)|contract review/.test(q) &&
        !/floor|measurement|take.?off/.test(q);
      const facts =
        tender && can("viewSummary") && (wantsSummary || online)
          ? await savedSummaryFacts(tender)
          : undefined;
      if (
        wantsSummary &&
        exportRequest &&
        can("viewSummary") &&
        (!q.includes("contract") || can("viewContracts"))
      ) {
        const section = q.includes("contract")
          ? "Contract Review"
          : "Tender Summary";
        downloadReport(
          project.title + " - " + section,
          reportRows(
            projectTuple,
            tender,
            project.status,
            section,
            true,
            facts,
          ),
          q.includes("word") ? "docx" : "xlsx",
        );
        response = section + " downloaded.";
      } else if (online && ready) {
        const indexed =
          viewDocs && !attachments.length ? await getSourceText(id) : {};
        const excerpts = relevantExcerpts(indexed, question);
        const useIndex = Object.values(indexed).some(Boolean);
        const sources =
          viewDocs && !useIndex
            ? attachments.length
              ? attachments
              : await getSources(id)
            : [];
        const files = await sourceFiles(sources);
        if (sources.length && !files.length)
          throw Error("Select a PDF, image, Office or text source.");
        const data = {
          project: project.title,
          client: project.client,
          value: project.value,
          deadline: project.deadline,
          status: project.status,
          summary: can("viewSummary")
            ? reportRows(
                projectTuple,
                tender,
                project.status,
                "Tender Summary",
                true,
                facts,
              )
            : undefined,
          schedule: estimate ? schedule : undefined,
          quantities: estimate ? quantities : undefined,
          sourceExcerpts: excerpts,
          context: history.slice(-3),
          question,
        };
        const reply = await askAI<Reply>(
          "assistant",
          JSON.stringify(data),
          files,
        );
        response =
          typeof reply.answer === "string"
            ? reply.answer
            : "Review the project information.";
        options = Array.isArray(reply.options)
          ? reply.options.filter((s) => typeof s === "string").slice(0, 4)
          : [];
        if (estimate) {
          const next: ScheduleRow[] = [];
          if (Array.isArray(reply.schedule))
            for (const row of reply.schedule) {
              if (
                typeof row.description !== "string" ||
                !row.description.trim() ||
                schedule
                  .concat(next)
                  .some(
                    (r) =>
                      r.description.toLowerCase() ===
                      row.description!.toLowerCase(),
                  )
              )
                continue;
              let ref = String(row.ref || "");
              if (!ref || schedule.concat(next).some((r) => r.ref === ref))
                ref = "AI-" + crypto.randomUUID().slice(0, 8);
              next.push({
                ref,
                description: row.description,
                qty: String(row.qty ?? ""),
                unit: String(row.unit ?? ""),
                trade: String(row.trade || "Unassigned"),
                package: String(row.package || row.trade || "Unassigned"),
                confidence: 0,
              });
            }
          if (next.length) {
            schedule = [...schedule, ...next];
            saveSchedule(id, schedule);
            response +=
              "\nSaved " + next.length + " draft schedule items for review.";
          }
          if (Array.isArray(reply.quantities)) {
            const valid = reply.quantities.filter(
              (r) =>
                r &&
                typeof r.item === "string" &&
                typeof r.source === "string" &&
                r.source.trim() &&
                typeof r.unit === "string" &&
                Number.isFinite(r.quantity) &&
                r.quantity >= 0,
            );
            if (valid.length) {
              quantities = saveWork(id, (w) => ({
                ...w,
                quantities: [
                  ...w.quantities,
                  ...valid.filter(
                    (r) =>
                      !w.quantities.some(
                        (v) =>
                          v.item === r.item &&
                          v.source === r.source &&
                          v.unit === r.unit &&
                          v.quantity === r.quantity,
                      ),
                  ),
                ],
              })).quantities;
              response += "\nMeasurements saved for review.";
            }
          }
          if (reply.prepareEnquiries === true) {
            const n = makeEnquiries(
              id,
              project.title,
              schedule.map((r) => r.trade),
            );
            response += "\n" + n + " new enquiry drafts prepared.";
          }
          if (reply.exportQuantities === true && quantities.length)
            downloadReport(project.title + " - Takeoff", [
              [project.title],
              ["Item", "Quantity", "Unit", "Source"],
              ...quantities.map((r) => [r.item, r.quantity, r.unit, r.source]),
            ]);
        }
      } else if (
        estimate &&
        /enquir|inquir|quantit|measure|take.?off|floor|door|wall|ceiling|toilet|schedule/.test(
          q,
        )
      ) {
        const answers: string[] = [];
        if (/schedule/.test(q)) {
          if (
            schedule.length &&
            exportRequest &&
            !/measure|take.?off|floor/.test(q)
          ) {
            downloadReport(project.title + " - Schedule", [
              ["Ref", "Description", "Quantity", "Unit", "Trade"],
              ...schedule.map((r) => [
                r.ref,
                r.description,
                r.qty,
                r.unit,
                r.trade,
              ]),
            ]);
            answers.push("Schedule exported to Excel.");
          } else
            answers.push(
              schedule.length
                ? schedule.length +
                    " work items are available in the full schedule."
                : "Import a schedule in Revision Diff, add work items, or enable document analysis.",
            );
        }
        if (
          /quantit|measure|take.?off|floor|door|wall|ceiling|toilet/.test(q)
        ) {
          const filter = q.match(/floor|door|wall|ceiling|toilet/)?.[0];
          const relevant = quantities.filter(
            (r) => !filter || r.item.toLowerCase().includes(filter),
          );
          if (relevant.length && exportRequest) {
            downloadReport(project.title + " - Recorded measurements", [
              ["Item", "Quantity", "Unit", "Source"],
              ...relevant.map((r) => [r.item, r.quantity, r.unit, r.source]),
            ]);
            answers.push("Exported the matching recorded measurements.");
          } else
            answers.push(
              relevant.length
                ? relevant
                    .map(
                      (r) =>
                        r.item +
                        " · " +
                        r.quantity +
                        " " +
                        r.unit +
                        " · " +
                        r.source,
                    )
                    .join("\n")
                : "No matching measurements are recorded. Enter verified dimensions in Quantity Takeoff" +
                    (ready
                      ? " or enable AI and select a dimensioned drawing."
                      : ". Drawing analysis requires the configured AI service."),
            );
        }
        if (/enquir|inquir/.test(q)) {
          answers.push(
            schedule.length
              ? makeEnquiries(
                  id,
                  project.title,
                  schedule.map((r) => r.trade),
                ) +
                  " new enquiry drafts prepared. Review them in Enquiry Management."
              : "Allocate trades in the schedule before preparing enquiries.",
          );
        }
        response = answers.join("\n");
      } else if (wantsSummary && can("viewSummary")) {
        response = reportRows(
          projectTuple,
          tender,
          project.status,
          "Tender Summary",
          true,
          facts,
        )
          .filter((r) => r.length === 2 && r[1] !== "—")
          .map((r) => r.join(" · "))
          .join("\n");
      } else if (viewDocs && tender?.files.length) {
        const indexed = await getSourceText(id);
        const texts = Object.keys(indexed).length
          ? indexed
          : Object.fromEntries(tender.files.map((f) => [f.name, f.text]));
        const matches = relevantExcerpts(texts, question, 3);
        response = matches.length
          ? matches
              .map(
                (m) =>
                  m.file.split("/").pop() +
                  (m.location ? " · " + m.location : "") +
                  "\n" +
                  m.text,
              )
              .join("\n\n")
          : "No matching passage found. Try a term from the document, or search the tender pack in Documents.";
      } else {
        response = ready
          ? "Enable AI to interpret this instruction, or choose an available action."
          : "Choose an available action. Free-form document and drawing analysis requires the configured AI service.";
        options = presets.filter((_, i) =>
          i === 0 ? can("viewSummary") : estimate,
        );
      }
      setHistory((h) => [...h, { question, answer: response, options }]);
    } catch (e) {
      setPrompt(question);
      toast.error(
        e instanceof Error ? e.message : "Could not complete this instruction.",
      );
    } finally {
      setBusy(false);
    }
  }
  const suggestions = history.at(-1)?.options;
  const actions = suggestions?.length
    ? suggestions
    : presets.filter((_, i) =>
        i === 0 ? can("viewSummary") : can("estimate"),
      );
  const resetProject = (value: string) => {
    pick(value);
    setHistory([]);
    attach([]);
    setMessage("");
  };
  return (
    <section
      ref={assistantRef}
      className="tender-assistant"
      data-expanded={expanded}
      aria-label="Tender assistant"
    >
      <form
        className="ta-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void run(prompt);
        }}
      >
        <Sparkles size={19} className="ta-spark" aria-hidden="true" />
        <label className="ta-input-wrap">
          <span className="sr-only">Tender assistant instruction</span>
          <input
            placeholder="What would you like to do?"
            value={prompt}
            onFocus={() => expand(true)}
            onClick={() => expand(true)}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="ta-toggle"
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse" : "Expand tender assistant"}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
        <button
          type="submit"
          className="ta-send"
          disabled={busy || !prompt.trim()}
          aria-label="Run instruction"
          title="Run instruction"
        >
          {busy ? (
            <LoaderCircle size={18} className="ta-spinner" />
          ) : (
            <ArrowUp size={18} />
          )}
        </button>
      </form>
      {expanded && (
        <div className="ta-workspace">
          <div className="ta-context">
            <h2>Tender assistant</h2>
            <div className="ta-field">
              <span className="ta-label">
                <FolderClosed size={15} aria-hidden="true" /> Project
              </span>
              {focus ? (
                <details key={focus} className="ta-focused-project">
                  <summary className="ta-project" title={project?.title}>
                    <span>{project?.title}</span>
                    <ChevronDown
                      className="ta-caret"
                      size={14}
                      aria-hidden="true"
                    />
                  </summary>
                </details>
              ) : (
                <ProjectPicker
                  rows={rows}
                  value={selected}
                  disabled={busy}
                  onChange={resetProject}
                />
              )}
            </div>
          </div>
          {history.length > 0 && (
            <div className="ta-thread" aria-label="Recent replies">
              {history.slice(-3).map((turn, index) => (
                <article key={index}>
                  <strong>{turn.question}</strong>
                  <p>{turn.answer}</p>
                </article>
              ))}
            </div>
          )}
          <div
            className="ta-shortcuts"
            role="group"
            aria-label="Suggested instructions"
          >
            {actions.map((value) => {
              const action = quickActions[presets.indexOf(value)];
              const Icon = action?.icon ?? Sparkles;
              return (
                <button
                  key={value}
                  type="button"
                  aria-label={value}
                  disabled={busy}
                  onClick={() => void run(value)}
                >
                  <span className="ta-action-icon" data-tone={action?.tone}>
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span className="ta-action-copy">
                    <strong>{action?.title ?? value}</strong>
                    {action && <small>{action.detail}</small>}
                  </span>
                  <ArrowUpRight
                    className="ta-action-arrow"
                    size={15}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          {ready && (
            <div className="ta-options">
              <label>
                <input
                  type="checkbox"
                  checked={online}
                  onChange={(e) => setOnline(e.target.checked)}
                />{" "}
                Use OpenAI with project data
              </label>
              {online && can("viewDocuments") && (
                <label>
                  Source files{" "}
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.docx,.txt,.csv"
                    onChange={(e) => attach(Array.from(e.target.files || []))}
                  />
                </label>
              )}
            </div>
          )}
          <div role="status" className="ta-status">
            {busy ? "Working on the project…" : message}
          </div>
        </div>
      )}
    </section>
  );
}
