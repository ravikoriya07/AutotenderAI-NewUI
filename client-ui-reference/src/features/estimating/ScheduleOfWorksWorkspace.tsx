import { readSchedule, sampleSchedule, saveSchedule } from "./work";
import { downloadReport } from "../../shared/office";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  Download,
  FileCheck2,
} from "lucide-react";

export function ScheduleOfWorksWorkspace({
  onBack,
  projectId,
}: {
  onBack: () => void;
  projectId: string;
}) {
  const [stage, setStage] = useState<
    "sources" | "review" | "allocation" | "export"
  >("sources");
  const [analysing, setAnalysing] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const [filter, setFilter] = useState<"all" | "review">("all");
  const [rows, setRows] = useState(() => {
    const stored = readSchedule(projectId);
    return stored.length
      ? stored
      : projectId === "sample-0"
        ? sampleSchedule
        : [];
  });
  const needsReview = rows.filter(
    (row) => row.confidence < 80 || row.trade === "Unassigned",
  ).length;
  const runAnalysis = () => {
    setAnalysing(true);
    setSaveError(false);
    window.setTimeout(() => {
      setRows((items) =>
        items.map((row) =>
          row.trade === "Unassigned" &&
          projectId === "sample-0" &&
          row.ref === "6.11"
            ? {
                ...row,
                trade: "General works",
                package: "Builders work",
                confidence: 82,
              }
            : row,
        ),
      );
      setAnalysing(false);
      setStage("review");
    }, 1100);
  };
  const updateRow = (ref: string, key: "trade" | "package", value: string) => {
    setRows((items) =>
      items.map((row) =>
        row.ref === ref
          ? { ...row, [key]: value, confidence: Math.max(row.confidence, 86) }
          : row,
      ),
    );
    setSaveError(false);
  };
  const downloadSchedule = () => {
    const header = [
      "Reference",
      "Description",
      "Quantity",
      "Unit",
      "Trade",
      "Package",
      "Confidence (%)",
    ];
    const csv = [
      header,
      ...rows.map(
        ({
          ref,
          description,
          qty,
          unit,
          trade,
          package: workPackage,
          confidence,
        }) => [ref, description, qty, unit, trade, workPackage, confidence],
      ),
    ]
      .map((row) =>
        row
          .map((value) => {
            const cell = String(value);
            const safeCell = /^[\s]*[=+@-]/.test(cell) ? "'" + cell : cell;
            return '"' + safeCell.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "schedule-of-works.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const visible =
    filter === "review"
      ? rows.filter((row) => row.confidence < 80 || row.trade === "Unassigned")
      : rows;
  const steps = [
    ["sources", "Sources", "Schedule and project documents"],
    ["review", "AI review", "Check gaps and confidence"],
    ["allocation", "Trade allocation", "Confirm work packages"],
    ["export", "Ready to export", "Review pricing export"],
  ] as const;
  return (
    <div className="sow-v2 relative z-10 w-full bg-[#f1f0ee] lg:h-[max(36rem,calc(100dvh-7rem))]">
      <section className="flex h-full min-h-0 flex-col">
        <header className="flex min-h-20 flex-wrap items-center gap-2 px-2 py-3 sm:px-4">
          <button
            aria-label="Back to full schedule"
            onClick={onBack}
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-neutral-200 bg-white text-neutral-700"
          >
            <ArrowLeft className="size-4" />
          </button>
          <h2 className="font-display text-lg">Trade split</h2>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <button
              disabled={!rows.length}
              onClick={() =>
                downloadReport("Schedule of works", [
                  [
                    "Ref",
                    "Description",
                    "Quantity",
                    "Unit",
                    "Trade",
                    "Package",
                  ],
                  ...rows.map((r) => [
                    r.ref,
                    r.description,
                    r.qty,
                    r.unit,
                    r.trade,
                    r.package,
                  ]),
                ])
              }
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[9px] font-semibold"
            >
              <Download className="mr-1 inline size-3.5" />
              Export Excel
            </button>
            <button
              onClick={() => setStage("export")}
              className="rounded-xl bg-blue-600 px-4 py-2 text-[9px] font-semibold text-white"
            >
              Review export
            </button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-1 pb-4 lg:flex-row lg:px-4">
          <aside className="flex w-full shrink-0 flex-col lg:w-[270px] rounded-[24px] border border-neutral-200 bg-white p-3 shadow-sm">
            <div className="p-3">
              <b className="font-display text-sm">Build your schedule</b>
              <p className="mb-0 mt-1 text-[9px] leading-4 text-neutral-400">
                Turn pricing documents into reviewed trade packages.
              </p>
            </div>
            <div className="mt-2 space-y-1">
              {steps.map(([id, title, note], index) => {
                const active = stage === id;
                const done =
                  steps.findIndex((step) => step[0] === stage) > index;
                return (
                  <button
                    onClick={() => setStage(id)}
                    key={id}
                    className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors ${active ? "bg-blue-50" : "hover:bg-neutral-50"}`}
                  >
                    <span
                      className={`grid size-7 shrink-0 place-items-center rounded-full text-[9px] font-bold ${active ? "bg-blue-600 text-white" : done ? "bg-emerald-100 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}
                    >
                      {done ? "✓" : index + 1}
                    </span>
                    <div>
                      <b
                        className={`block text-[10px] ${active ? "text-blue-700" : ""}`}
                      >
                        {title}
                      </b>
                      <span className="mt-1 block text-[8px] leading-3 text-neutral-400">
                        {note}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-auto rounded-2xl bg-neutral-50 p-3">
              <div className="flex justify-between text-[9px]">
                <span className="text-neutral-500">Overall progress</span>
                <b>
                  {stage === "sources"
                    ? "25"
                    : stage === "review"
                      ? "50"
                      : stage === "allocation"
                        ? "75"
                        : "100"}
                  %
                </b>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-200">
                <motion.i
                  animate={{
                    width:
                      stage === "sources"
                        ? "25%"
                        : stage === "review"
                          ? "50%"
                          : stage === "allocation"
                            ? "75%"
                            : "100%",
                  }}
                  className="block h-full rounded-full bg-blue-600"
                />
              </div>
            </div>
          </aside>
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-neutral-200 bg-white shadow-sm">
            {stage === "sources" ? (
              <div className="studio-scrollbar overflow-y-auto p-6">
                <div>
                  <h2 className="font-display m-0 text-lg">Sources</h2>
                  <p className="mt-1 text-[10px] text-neutral-500">
                    Review the current schedule and confirm the trade for each
                    work item.
                  </p>
                </div>
                <div className="mt-6 grid gap-3 lg:grid-cols-3">
                  {[
                    [
                      "Work items",
                      String(rows.length),
                      "In the current schedule",
                    ],
                    [
                      "Trade packages",
                      String(new Set(rows.map((r) => r.trade)).size),
                      "Current allocation",
                    ],
                    [
                      "Review required",
                      String(needsReview),
                      "Items to check before issue",
                    ],
                  ].map(([title, file, note]) => (
                    <article
                      key={title as string}
                      className="rounded-2xl border border-neutral-200 p-4"
                    >
                      <div className="flex items-start justify-between">
                        <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-600">
                          <FileCheck2 className="size-5" />
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-[8px] font-semibold text-emerald-700">
                          Ready
                        </span>
                      </div>
                      <b className="mt-4 block text-[11px]">
                        {title as string}
                      </b>
                      <span className="mt-1 block text-[9px] text-neutral-500">
                        {file as string}
                      </span>
                      <span className="mt-2 block text-[8px] text-neutral-400">
                        {note as string}
                      </span>
                    </article>
                  ))}
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={runAnalysis}
                    disabled={analysing || !rows.length}
                    className="rounded-xl bg-blue-600 px-5 py-3 text-[10px] font-semibold text-white disabled:opacity-60"
                  >
                    <Sparkles className="mr-1.5 inline size-4" />
                    {analysing
                      ? "Reading and matching documents…"
                      : "Review trade allocation"}
                  </button>
                </div>
              </div>
            ) : stage === "export" ? (
              <div className="grid flex-1 place-items-center p-8 text-center">
                <div className="max-w-md">
                  <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="size-8" />
                  </span>
                  <h2 className="font-display mt-5 text-xl">Pricing export</h2>
                  <p className="text-[10px] leading-5 text-neutral-500">
                    Download the current schedule as a CSV, including
                    quantities, trade allocations and confidence scores.
                  </p>
                  <div className="mt-5 grid grid-cols-3 gap-3">
                    {[
                      [String(rows.length), "Items"],
                      [
                        String(
                          new Set(
                            rows
                              .filter((row) => row.trade !== "Unassigned")
                              .map((row) => row.trade),
                          ).size,
                        ),
                        "Trades",
                      ],
                      [String(needsReview), "Need review"],
                    ].map(([value, label]) => (
                      <div key={label} className="rounded-xl bg-neutral-50 p-3">
                        <b className="block text-lg">{value}</b>
                        <span className="text-[8px] text-neutral-400">
                          {label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={downloadSchedule}
                    className="mt-6 w-full rounded-xl bg-blue-600 py-3 text-[10px] font-semibold text-white"
                  >
                    <Download className="mr-1.5 inline size-4" />
                    Download schedule CSV
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-neutral-100 p-5">
                  <div>
                    <h2 className="font-display m-0 text-base">
                      {stage === "review"
                        ? "Review AI matches"
                        : "Confirm trade allocation"}
                    </h2>
                    <p className="mb-0 mt-1 text-[9px] text-neutral-400">
                      {needsReview} items require attention before export.
                    </p>
                  </div>
                  <div className="ml-auto flex gap-2">
                    <button
                      onClick={() => setFilter("all")}
                      className={`rounded-lg px-3 py-2 text-[9px] font-semibold ${filter === "all" ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"}`}
                    >
                      All items
                    </button>
                    <button
                      onClick={() => setFilter("review")}
                      className={`rounded-lg px-3 py-2 text-[9px] font-semibold ${filter === "review" ? "bg-amber-500 text-white" : "bg-amber-50 text-amber-700"}`}
                    >
                      Needs review {needsReview}
                    </button>
                  </div>
                </div>
                <div className="studio-scrollbar min-h-0 max-h-[26rem] flex-1 overflow-auto lg:max-h-none">
                  <table className="w-full min-w-[900px] border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-neutral-50 text-[8px] uppercase tracking-wider text-neutral-400">
                      <tr>
                        {[
                          "Ref",
                          "Description",
                          "Qty",
                          "Unit",
                          "Overarching trade",
                          "Trade package",
                          "Confidence",
                        ].map((label) => (
                          <th
                            key={label}
                            className="border-b border-neutral-200 px-4 py-3"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((row) => (
                        <tr
                          key={row.ref}
                          className="border-b border-neutral-100 text-[9px] hover:bg-neutral-50"
                        >
                          <td className="px-4 py-3 font-semibold text-blue-700">
                            {row.ref}
                          </td>
                          <td className="max-w-md px-4 py-3 text-neutral-700">
                            {row.description}
                          </td>
                          <td className="px-4 py-3">{row.qty}</td>
                          <td className="px-4 py-3">{row.unit}</td>
                          <td className="px-3 py-2">
                            <select
                              value={row.trade}
                              onChange={(e) =>
                                updateRow(row.ref, "trade", e.target.value)
                              }
                              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-2 text-[9px]"
                            >
                              <option>{row.trade}</option>
                              {[
                                "Preliminaries",
                                "Demolition",
                                "Partitions",
                                "Mechanical",
                                "Electrical",
                                "General works",
                              ]
                                .filter((x) => x !== row.trade)
                                .map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.package}
                              onChange={(e) =>
                                updateRow(row.ref, "package", e.target.value)
                              }
                              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-2 text-[9px]"
                            >
                              <option>{row.package}</option>
                              {[
                                "Site setup",
                                "Strip out",
                                "Drylining",
                                "Glazing",
                                "Mechanical",
                                "Builders work",
                              ]
                                .filter((x) => x !== row.package)
                                .map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-1 text-[8px] font-semibold ${row.confidence >= 85 ? "bg-emerald-50 text-emerald-700" : row.confidence >= 75 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}
                            >
                              {row.confidence}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-neutral-100 p-4">
                  <span className="text-[9px] text-neutral-400">
                    {saveError
                      ? "Could not save the schedule. Try again."
                      : "Confirm to save changes in this browser."}
                  </span>
                  <button
                    onClick={() => {
                      try {
                        saveSchedule(projectId, rows);
                        setSaveError(false);
                        setStage(stage === "review" ? "allocation" : "export");
                      } catch {
                        setSaveError(true);
                      }
                    }}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-[10px] font-semibold text-white"
                  >
                    {stage === "review"
                      ? "Confirm and continue"
                      : "Save and review export"}
                    <ChevronRight className="ml-1 inline size-3.5" />
                  </button>
                </div>
              </>
            )}
          </main>
        </div>
      </section>
      {analysing && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-neutral-950/65 backdrop-blur-sm">
          <div className="rounded-3xl border border-white/10 bg-neutral-900 p-8 text-center text-white shadow-2xl">
            <span className="mx-auto block size-10 animate-spin rounded-full border-4 border-white/20 border-t-blue-500" />
            <b className="mt-4 block text-sm">Building your schedule</b>
            <span className="mt-2 block text-[9px] text-neutral-400">
              Matching {rows.length} sample line items against project evidence…
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
