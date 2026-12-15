import { preferences } from "../settings/WorkspacePreferences";
import type React from "react";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  FolderKanban,
  Library,
  Clock3,
  FileText,
  AlertTriangle,
} from "lucide-react";
import { Calendar } from "./Calendar";
import {
  projectRows,
  parseProjectValue,
  readTenders,
  isActiveBid,
} from "../projects/projectData";
import { useRoleAccess } from "../settings/roleAccess";

function Counter({
  to,
  prefix = "",
  suffix = "",
}: {
  to: number;
  prefix?: string;
  suffix?: string;
}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let id = 0,
      s = performance.now();
    const f = (t: number) => {
      const p = Math.min((t - s) / 850, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) id = requestAnimationFrame(f);
    };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return (
    <>
      {prefix}
      {n.toLocaleString()}
      {suffix}
    </>
  );
}
const livePreviewLimit = 3;

export function Dashboard({
  onOpenProjects,
  onOpenProject,
}: {
  onOpenProjects: () => void;
  onOpenProject: (id: string) => void;
}) {
  const projects = projectRows();
  const active = projects.filter((project) => isActiveBid(project.status));
  const liveOps: Opportunity[] = active.map(
    ({ id, title, client, value, deadline, status, progress }) => [
      title,
      client || "—",
      value || "—",
      deadline || "—",
      status,
      progress,
      id,
    ],
  );
  const submittedOps: Opportunity[] = projects
    .filter((p) => p.status === "Awaiting outcome")
    .map((p) => [p.title, p.client, p.value, p.deadline, p.status, 100, p.id]);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Metric
          label="Current tender value"
          value={active.reduce(
            (sum, p) => sum + (parseProjectValue(p.value) ?? 0),
            0,
          )}
          prefix="£"
          note="New and in-progress tenders"
          icon={FolderKanban}
        />
        <Metric
          label="Active bids"
          value={active.length}
          note="New and in-progress tenders"
          icon={FileText}
        />
        <Metric
          label="Projects"
          value={projects.length}
          note={`${projects.filter((p) => p.status === "Completed").length} completed`}
          icon={FolderKanban}
        />
        <Metric
          label="Frameworks"
          value={12}
          note="2 newly approved"
          icon={Library}
        />
        <Metric label="SQ's" value={6} note="2 due this week" icon={Clock3} />
      </div>
      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[2.05fr_1fr]">
        <div className="space-y-3">
          <OpportunitySection
            title="Live Opportunities"
            badge={`${active.length} total`}
            rows={liveOps.slice(0, livePreviewLimit)}
            showProgressLabel
            onOpenProject={onOpenProject}
            footer={
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={onOpenProjects}
                  className="min-h-11 px-3 text-xs font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  View all projects
                </button>
              </div>
            }
          />
          <OpportunitySection
            title="Expected Opportunities"
            badge="3 upcoming"
            rows={expectedOps}
            green
          />
          <OpportunitySection
            title="Submitted / Awaiting Outcome"
            badge={submittedOps.length + " pending"}
            onOpenProject={onOpenProject}
            footer={
              !submittedOps.length && (
                <p className="text-xs text-neutral-500">
                  No tenders awaiting a decision.
                </p>
              )
            }
            rows={submittedOps}
          />
        </div>
        <div className="space-y-3">
          <Notifications />
          <Calendar
            deadlines={active.map(({ id, title, calendarDate }) => ({
              id,
              title,
              date: calendarDate,
            }))}
          />
        </div>
      </div>
    </>
  );
}
function Metric({
  label,
  value,
  note,
  icon: Icon,
  prefix,
  suffix,
}: {
  label: string;
  value: number;
  note: string;
  icon: React.ElementType;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2, boxShadow: "0 16px 36px rgba(35,32,28,.08)" }}
      className="relative min-h-40 rounded-[20px] border border-neutral-200 bg-white p-5"
    >
      <div className="absolute right-5 top-5 grid size-10 place-items-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-700">
        <Icon className="size-[18px]" />
      </div>
      <span className="text-xs font-semibold text-neutral-500">{label}</span>
      <h2 className="font-display my-4 text-3xl font-extrabold text-neutral-900">
        <Counter to={value} prefix={prefix} suffix={suffix} />
      </h2>
      <p className="m-0 text-[11px] font-medium text-neutral-500">{note}</p>
    </motion.article>
  );
}
type Opportunity = [
  string,
  string,
  string,
  string,
  string,
  number | null,
  string?,
];
const expectedOps: Opportunity[] = [
  [
    "Airport Terminal Expansion",
    "Regional Airport Authority",
    "£15,000,000",
    "15 Feb",
    "Forecasted",
    15,
  ],
  [
    "Smart City Infrastructure",
    "City Council",
    "£8,500,000",
    "01 Mar",
    "Pending approval",
    10,
  ],
  [
    "Green Energy Facility",
    "Energy Solutions Ltd",
    "£12,000,000",
    "28 Feb",
    "Forecasted",
    18,
  ],
];
function OpportunitySection({
  title,
  badge,
  rows,
  green,
  footer,
  showProgressLabel = false,
  onOpenProject,
}: {
  title: string;
  badge: string;
  rows: Opportunity[];
  green?: boolean;
  footer?: React.ReactNode;
  showProgressLabel?: boolean;
  onOpenProject?: (id: string) => void;
}) {
  const { can } = useRoleAccess();
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-6"
    >
      <div className="mb-5 flex items-center justify-between">
        <h3 className="font-display m-0 text-base font-bold">{title}</h3>
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${green ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}
        >
          {badge}
        </span>
      </div>
      <div className="space-y-3">
        {rows.map((r, i) => (
          <motion.article
            whileHover={{ x: 3 }}
            className="relative rounded-2xl border border-neutral-200 p-4 transition-shadow hover:shadow-md"
            key={r[6] ?? r[0]}
          >
            {onOpenProject && r[6] !== undefined && (
              <button
                type="button"
                aria-label={
                  can("viewSummary")
                    ? `Open Tender Summary for ${r[0]}`
                    : `Open ${r[0]}`
                }
                onClick={() => {
                  if (r[6] !== undefined) onOpenProject(r[6]);
                }}
                className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
            )}
            <div className="flex items-start justify-between gap-4">
              <div>
                <b className="block text-[13px]">{r[0]}</b>
                <span className="mt-1 block text-[11px] text-neutral-500">
                  {r[1]}
                </span>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${green ? "bg-violet-100 text-violet-700" : i === 0 ? "bg-rose-100 text-rose-700" : "bg-sky-100 text-sky-700"}`}
              >
                {r[4]}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <small className="block text-[10px] text-neutral-400">
                  {green ? "Expected value" : "Value"}
                </small>
                <b className="text-xs">{r[2]}</b>
              </div>
              <div>
                <small className="block text-[10px] text-neutral-400">
                  {green ? "Expected start" : "Deadline"}
                </small>
                <b
                  className={`text-xs ${i === 0 && !green ? "text-rose-600" : "text-blue-600"}`}
                >
                  {r[3]}
                </b>
              </div>
            </div>
            {!green && r[5] !== null && (
              <div className="mt-4 flex items-center gap-2">
                <div className="h-1.5 grow overflow-hidden rounded bg-neutral-100">
                  <motion.i
                    initial={{ width: 0 }}
                    animate={{ width: `${r[5]}%` }}
                    transition={{ delay: 0.1 + i * 0.06 }}
                    className={`block h-full rounded ${i === 0 ? "bg-rose-500" : i === 1 ? "bg-violet-500" : "bg-sky-500"}`}
                  />
                </div>
                {showProgressLabel && (
                  <span
                    className="text-[11px] font-semibold tabular-nums"
                    aria-label={`Tender progress ${r[5]}%`}
                  >
                    {r[5]}%
                  </span>
                )}
              </div>
            )}
          </motion.article>
        ))}
      </div>
      {footer}
    </motion.section>
  );
}
function Notifications() {
  const prefs = preferences(),
    { can } = useRoleAccess();
  let name = "Ramil Veliiev";
  try {
    const profile = JSON.parse(
      localStorage.getItem("autotender-account-Profile") || "{}",
    );
    name =
      [profile["First name"], profile["Last name"]].filter(Boolean).join(" ") ||
      name;
  } catch {}
  const notes: string[][] = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  for (const p of readTenders()) {
    if (!isActiveBid(p.status)) continue;
    if (
      can("viewTeam") &&
      prefs.assignments &&
      p.participants
        ?.split(/\r?\n/)
        .some(
          (line) =>
            line.split(" — ")[0].trim().toLowerCase() === name.toLowerCase(),
        )
    )
      notes.push(["Project assignment", p.title, "Project team"]);
    const days = (new Date(p.deadline).getTime() - now.getTime()) / 86400000;
    if (prefs.deadlines && days >= 0 && days <= 7)
      notes.push(["Deadline approaching", p.title, p.deadline]);
  }
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-neutral-100 p-6">
        <div>
          <h3 className="font-display m-0 text-base font-bold">
            Notifications
          </h3>
          <p className="mt-1 text-[11px] text-neutral-400">
            Updates requiring your attention
          </p>
        </div>
        <span className="rounded-full bg-neutral-900 px-2.5 py-1 text-[10px] font-bold text-white">
          {notes.length} updates
        </span>
      </div>
      <div className="px-5">
        {!notes.length && (
          <p className="text-sm text-neutral-500">No current notifications.</p>
        )}
        {notes.map((n, i) => {
          const Icon = i === 0 ? Clock3 : i === 1 ? AlertTriangle : FileText;
          return (
            <motion.div
              whileHover={{ x: 2 }}
              className="relative flex gap-3 border-b border-neutral-100 py-4 last:border-0"
              key={n.join("-")}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-700">
                <Icon className="size-4" />
              </span>
              <div>
                <b className="block text-xs text-neutral-900">{n[0]}</b>
                <span className="mt-1 block text-[10px] leading-4 text-neutral-500">
                  {n[1]}
                </span>
                <small className="mt-1 block text-[9px] text-neutral-400">
                  {n[2]}
                </small>
              </div>
              {i < 2 && (
                <i className="absolute right-0 top-5 size-2 rounded-full bg-blue-500" />
              )}
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
