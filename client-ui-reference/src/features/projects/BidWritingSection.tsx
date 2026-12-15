import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChartNoAxesCombined,
  CheckCircle2,
  Sparkles,
  Download,
  FileCheck2,
  Target,
  PenTool,
} from "lucide-react";
import { InfoCard } from "./InfoCard";

export function BidWritingSection() {
  const questions = [
    {
      title: "Quality management approach",
      weight: "20%",
      status: "In review",
      words: "842 / 1,000",
    },
    {
      title: "Delivery methodology",
      weight: "25%",
      status: "Drafting",
      words: "618 / 1,200",
    },
    {
      title: "Social value commitments",
      weight: "15%",
      status: "Not started",
      words: "0 / 750",
    },
    {
      title: "Health, safety and wellbeing",
      weight: "20%",
      status: "Complete",
      words: "956 / 1,000",
    },
    {
      title: "Sustainability and carbon",
      weight: "20%",
      status: "Drafting",
      words: "431 / 800",
    },
  ];
  const drafts = [
    "DCK Construction will deliver the Northbridge Civic Centre through a collaborative, evidence-led management approach that places quality ownership with every member of the project team.",
    "Our Project Quality Plan will translate the Employer’s Requirements into clear inspection, testing and approval gates. Digital checklists, hold points and photographic records will provide a complete audit trail from design coordination through to handover.",
    "Weekly quality reviews will be chaired by the Project Manager, with trend reporting used to identify recurring issues early and agree corrective actions before they affect programme or cost.",
  ];
  const [selected, setSelected] = useState(0);
  const [text, setText] = useState(drafts.join("\n\n"));
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const statusTone = (status: string) =>
    status === "Complete"
      ? "bg-emerald-50 text-emerald-700"
      : status === "In review"
        ? "bg-blue-50 text-blue-700"
        : status === "Drafting"
          ? "bg-violet-50 text-violet-700"
          : "bg-neutral-100 text-neutral-500";
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      <div className="card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-violet-50 text-violet-600">
                <PenTool className="size-4" />
              </span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[9px] font-semibold text-neutral-600">
                Quality submission
              </span>
            </div>
            <h2 className="font-display m-0 text-xl">Bid Writing</h2>
            <p className="mb-0 mt-1 text-[11px] text-neutral-500">
              Build, review and approve every scored response in one workspace.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              disabled
              title="Unavailable in this demo"
              className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-[10px] font-semibold"
            >
              <Download className="size-4" />
              Export draft
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="flex items-center gap-2 rounded-xl bg-neutral-900 px-3 py-2.5 text-[10px] font-semibold text-white"
            >
              <CheckCircle2 className="size-4" />
              Send for review
            </button>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <InfoCard
            label="Overall progress"
            value="64%"
            icon={ChartNoAxesCombined}
          />
          <InfoCard
            label="Responses complete"
            value="1 of 5"
            icon={FileCheck2}
          />
          <InfoCard label="Quality weighting" value="60%" icon={Target} />
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)_260px]">
        <aside className="card overflow-hidden">
          <div className="border-b border-neutral-100 p-4">
            <div className="flex items-center justify-between">
              <b className="text-xs">Response plan</b>
              <span className="text-[9px] text-neutral-400">5 questions</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-100">
              <motion.i
                initial={{ width: 0 }}
                animate={{ width: "64%" }}
                className="block h-full rounded-full bg-neutral-900"
              />
            </div>
          </div>
          <div className="p-2">
            {questions.map((q, i) => (
              <button
                onClick={() => setSelected(i)}
                key={q.title}
                className={`mb-1 w-full rounded-xl border-0 p-3 text-left transition-colors ${selected === i ? "bg-neutral-900 text-white" : "bg-transparent hover:bg-neutral-50"}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-lg text-[9px] font-bold ${selected === i ? "bg-white/15" : "bg-neutral-100 text-neutral-500"}`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[11px] leading-4">{q.title}</b>
                    <div
                      className={`mt-2 flex items-center justify-between text-[9px] ${selected === i ? "text-neutral-300" : "text-neutral-400"}`}
                    >
                      <span>{q.weight} score</span>
                      <span>{q.words}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <main className="card overflow-hidden">
          <div className="border-b border-neutral-100 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[9px] font-semibold uppercase tracking-[.15em] text-neutral-400">
                  Question {selected + 1} · {questions[selected].weight}{" "}
                  weighting
                </span>
                <h3 className="font-display mb-1 mt-2 text-base">
                  {questions[selected].title}
                </h3>
                <p className="m-0 text-[10px] text-neutral-500">
                  Explain your proposed approach, controls, responsibilities and
                  measurable outcomes.
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${statusTone(questions[selected].status)}`}
              >
                {questions[selected].status}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1 border-b border-neutral-100 px-4 py-2">
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold hover:bg-neutral-100"
            >
              B
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded-lg px-2.5 py-1.5 text-[11px] italic hover:bg-neutral-100"
            >
              I
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded-lg px-2.5 py-1.5 text-[11px] underline hover:bg-neutral-100"
            >
              U
            </button>
            <i className="mx-1 h-5 w-px bg-neutral-200" />
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded-lg px-2.5 py-1.5 text-[10px] hover:bg-neutral-100"
            >
              Heading
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded-lg px-2.5 py-1.5 text-[10px] hover:bg-neutral-100"
            >
              List
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="ml-auto flex items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1.5 text-[9px] font-semibold text-violet-700"
            >
              <Sparkles className="size-3" />
              Improve with AI
            </button>
          </div>
          <textarea
            aria-label="Bid response editor"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-[460px] w-full resize-none border-0 bg-white p-6 text-[12px] leading-7 text-neutral-700 outline-none"
          />
          <div className="flex items-center justify-between border-t border-neutral-100 px-5 py-3 text-[9px] text-neutral-400">
            <span>Saved just now</span>
            <span
              className={
                wordCount > 1000 ? "text-rose-600" : "text-neutral-500"
              }
            >
              {wordCount} / 1,000 words
            </span>
          </div>
        </main>

        <aside className="space-y-4">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display m-0 text-sm">Response score</h3>
              <b className="text-lg">
                78<span className="text-[10px] text-neutral-400">/100</span>
              </b>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-100">
              <motion.i
                initial={{ width: 0 }}
                animate={{ width: "78%" }}
                className="block h-full rounded-full bg-emerald-500"
              />
            </div>
            {[
              ["Answers the question", 92],
              ["Evidence & proof", 68],
              ["Client focus", 81],
              ["Readability", 76],
            ].map(([label, value]) => (
              <div key={label as string} className="mt-4">
                <div className="mb-1.5 flex justify-between text-[9px]">
                  <span className="text-neutral-500">{label}</span>
                  <b>{value}%</b>
                </div>
                <div className="h-1 overflow-hidden rounded bg-neutral-100">
                  <i
                    className="block h-full rounded bg-neutral-700"
                    style={{ width: `${value}%` }}
                  />
                </div>
              </div>
            ))}
          </section>
          <section className="card p-5">
            <h3 className="font-display mt-0 text-sm">Review checklist</h3>
            {[
              "Directly answers each requirement",
              "Includes measurable evidence",
              "References client priorities",
              "Within the word limit",
            ].map((item, i) => (
              <div
                key={item}
                className="flex gap-2 border-b border-neutral-100 py-3 last:border-0"
              >
                <CheckCircle2
                  className={`size-4 shrink-0 ${i < 3 ? "text-emerald-500" : "text-neutral-300"}`}
                />
                <span className="text-[10px] leading-4 text-neutral-600">
                  {item}
                </span>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </motion.section>
  );
}
