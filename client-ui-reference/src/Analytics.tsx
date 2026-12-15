import { isActiveBid } from "./features/projects/projectData";
import { useState } from "react";
import {
  AlertTriangle,
  Calculator,
  Trophy,
  TrendingUp,
  CalendarDays,
  CircleDollarSign,
  FolderKanban,
} from "lucide-react";
import {
  parseProjectValue,
  projectRows,
  readTenders,
} from "./features/projects/projectData";
import { useRoleAccess } from "./features/settings/roleAccess";

const currency = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});
const day = 86_400_000;
const dayNumber = (value: Date) =>
  Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / day;

function parseDeadline(value: string) {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = iso
    ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    : new Date(value);
  if (!/\b\d{4}\b/.test(value) || Number.isNaN(date.getTime())) return null;
  if (
    iso &&
    (date.getMonth() !== Number(iso[2]) - 1 ||
      date.getDate() !== Number(iso[3]))
  )
    return null;
  return date;
}

export default function Analytics() {
  const { can } = useRoleAccess();
  const showRisks = can("viewContracts");
  const [windowDays, setWindowDays] = useState(30);
  const tenders = readTenders();
  const rows = projectRows(tenders);
  const active = rows.filter((project) => isActiveBid(project.status));
  const today = dayNumber(new Date());
  const projects = active.map((project) => {
    const deadline = parseDeadline(project.calendarDate);
    return {
      ...project,
      pounds: parseProjectValue(project.value),
      days: deadline ? dayNumber(deadline) - today : null,
    };
  });
  const dated = projects
    .filter((project) => project.days !== null)
    .sort((a, b) => a.days! - b.days!);
  const overdue = dated.filter((project) => project.days! < 0);
  const upcoming = dated.filter(
    (project) => project.days! >= 0 && project.days! <= windowDays,
  );

  const unpriced = projects.filter((project) => project.pounds === null);
  const undated = projects.filter((project) => project.days === null);
  const total = projects.reduce(
    (sum, project) => sum + (project.pounds ?? 0),
    0,
  );
  const completed = rows.filter((project) => project.status === "Completed");
  const won = completed.filter((tender) => tender.outcome === "Won");
  const lost = completed.filter((tender) => tender.outcome === "Lost");
  const decided = won.length + lost.length;
  const estimating = tenders.filter(
    (tender) => isActiveBid(tender.status) && tender.estimating,
  );
  const valueOf = (items: { value: string }[]) => {
    const amounts = items
      .map(({ value }) => parseProjectValue(value))
      .filter((value): value is number => value !== null);
    return {
      value: amounts.reduce((sum, value) => sum + value, 0),
      priced: amounts.length,
    };
  };
  const wonValue = valueOf(won);
  const lostValue = valueOf(lost);
  const estimatingValue = valueOf(estimating);
  const shareWon = decided ? (won.length / decided) * 100 : null;
  const rate = (value: number) =>
    `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }).format(value)}%`;
  const money = (total: { value: number; priced: number }, count: number) =>
    total.priced || !count ? currency.format(total.value) : "—";
  const clients = new Map<
    string,
    { name: string; value: number; count: number }
  >();
  for (const project of projects) {
    if (project.pounds === null) continue;
    const name = project.client.trim() || "Client not specified";
    const key = name.toLowerCase();
    const current = clients.get(key) ?? { name, value: 0, count: 0 };
    clients.set(key, {
      ...current,
      value: current.value + project.pounds,
      count: current.count + 1,
    });
  }
  const ranked = [...clients.values()].sort((a, b) => b.value - a.value);
  const risks = (showRisks ? tenders : [])
    .filter((tender) => isActiveBid(tender.status))
    .flatMap((tender) =>
      (tender.registers?.contractTerms ?? [])
        .filter(
          (term) =>
            term.status === "High risk" || term.status === "Action required",
        )
        .map((term) => ({
          ...term,
          key: `${tender.id}-${term.id}`,
          project: tender.title,
        })),
    )
    .sort(
      (a, b) =>
        Number(b.status === "High risk") - Number(a.status === "High risk"),
    );
  const metrics = [
    {
      label: "Bids won",
      value: String(won.length),
      note: `${money(wonValue, won.length)} in recorded tender value`,
      icon: Trophy,
    },
    {
      label: "Win rate",
      value: shareWon === null ? "—" : rate(shareWon),
      note: "Based on bids with a recorded outcome",
      icon: TrendingUp,
    },
    {
      label: "Currently estimating",
      value: money(estimatingValue, estimating.length),
      note: `${estimating.length} bids marked Currently estimating`,
      icon: Calculator,
    },
    {
      label: "Current tender value",
      value:
        projects.length && !projects.some((project) => project.pounds !== null)
          ? "—"
          : currency.format(total),
      note: `${projects.length - unpriced.length} projects with a GBP value`,
      icon: CircleDollarSign,
    },
    {
      label: "Active bids",
      value: String(projects.length),
      note: `${projects.filter((project) => project.status === "In progress").length} in progress · ${completed.length} completed`,
      icon: FolderKanban,
    },
    {
      label: "Due in 7 days",
      value: String(
        dated.filter(({ days }) => days! >= 0 && days! <= 7).length,
      ),
      note: `${overdue.length} overdue`,
      icon: CalendarDays,
    },
    {
      label: "High contract risks",
      value: String(
        risks.filter(({ status }) => status === "High risk").length,
      ),
      note: `${risks.filter(({ status }) => status === "Action required").length} additional terms need action`,
      icon: AlertTriangle,
    },
  ];

  return (
    <div className="space-y-4 pb-6">
      <header className="px-1">
        <h1 className="font-display text-2xl font-extrabold">
          Director overview
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Tender pipeline, deadlines and commercial risks from Projects.
        </p>
      </header>
      <section
        aria-label="Key indicators"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {metrics
          .filter(({ icon }) => showRisks || icon !== AlertTriangle)
          .map(({ label, value, note, icon: Icon }) => (
            <article className="card min-w-0 p-4 sm:p-5" key={label}>
              <Icon aria-hidden="true" className="mb-3 size-5 text-blue-700" />
              <h2 className="text-xs font-semibold text-neutral-600">
                {label}
              </h2>
              <p className="font-display my-1 break-words text-lg font-bold sm:text-2xl">
                {value}
              </p>
              <p className="text-xs text-neutral-500">{note}</p>
            </article>
          ))}
      </section>
      <section className="card p-5">
        <h2 className="font-display text-base font-bold">Tender outcomes</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="text-xs text-neutral-500">Won tender value</span>
            <p className="font-display text-xl font-bold">
              {money(wonValue, won.length)}
            </p>
            <span className="text-xs text-neutral-500">
              {wonValue.priced}/{won.length} with a GBP value
            </span>
          </div>

          <div>
            <span className="text-xs text-neutral-500">Win rate by value</span>
            <p className="font-display text-xl font-bold">
              {wonValue.value + lostValue.value > 0
                ? rate(
                    (wonValue.value / (wonValue.value + lostValue.value)) * 100,
                  )
                : "—"}
            </p>
            <span className="text-xs text-neutral-500">
              Won share of priced, decided bids
            </span>
          </div>
        </div>
        {shareWon === null && (
          <p className="mt-4 text-sm text-neutral-500">
            Complete a project and choose Won or Lost to see the win rate.
          </p>
        )}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card min-w-0 p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">
                Bid deadlines
              </h2>
              <p className="text-xs text-neutral-500">
                Overdue tenders and upcoming submissions.
              </p>
            </div>
            <select
              aria-label="Deadline period"
              value={windowDays}
              onChange={(event) =>
                setWindowDays(Number(event.currentTarget.value))
              }
              className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs"
            >
              {[7, 30, 90].map((value) => (
                <option key={value} value={value}>
                  Next {value} days
                </option>
              ))}
            </select>
          </div>
          {!overdue.length && !upcoming.length && (
            <p className="text-sm text-neutral-500">
              No deadlines in this period.
            </p>
          )}
          <ul className="divide-y divide-neutral-100">
            {[...overdue, ...upcoming].map((project) => (
              <li
                key={project.id}
                className="flex flex-wrap items-start justify-between gap-2 py-3"
              >
                <div className="min-w-0">
                  <b className="block break-words text-sm">{project.title}</b>
                  <span className="text-xs text-neutral-500">
                    {project.calendarDate}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-xs font-semibold ${project.days! < 0 ? "bg-rose-50 text-rose-700" : "bg-blue-50 text-blue-700"}`}
                >
                  {project.days! < 0
                    ? `${-project.days!}d overdue`
                    : project.days === 0
                      ? "Due today"
                      : `In ${project.days}d`}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card min-w-0 p-5">
          <h2 className="font-display text-base font-bold">
            Client concentration
          </h2>
          <p className="mb-4 text-xs text-neutral-500">
            Share of active pipeline value by client.
          </p>
          {total <= 0 && (
            <p className="text-sm text-neutral-500">
              Add project values to see concentration.
            </p>
          )}
          {total > 0 && (
            <ul className="space-y-3">
              {ranked.slice(0, 6).map((client) => {
                const share = Math.round((client.value / total) * 100);
                return (
                  <li key={client.name}>
                    <div className="flex flex-wrap justify-between gap-1 text-xs">
                      <b>{client.name}</b>
                      <span className="text-neutral-600">
                        {currency.format(client.value)} · {share}%
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-1 h-1.5 rounded-full bg-neutral-100"
                    >
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${(client.value / total) * 100}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {showRisks && (
          <section className="card p-5">
            <h2 className="font-display text-base font-bold">
              Commercial risks
            </h2>
            <p className="mb-3 text-xs text-neutral-500">
              Open items recorded in Contract Review.
            </p>
            {!risks.length && (
              <p className="text-sm text-neutral-500">
                No high risks or actions have been recorded for active bids.
              </p>
            )}
            <ul className="divide-y divide-neutral-100">
              {risks.map((risk) => (
                <li
                  key={risk.key}
                  className="flex flex-wrap justify-between gap-2 py-3"
                >
                  <div className="min-w-0">
                    <b className="block break-words text-sm">{risk.name}</b>
                    <span className="text-xs text-neutral-500">
                      {risk.project}
                    </span>
                  </div>
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                    {risk.status}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card p-5">
          <h2 className="font-display text-base font-bold">
            Data completeness
          </h2>
          <dl className="my-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-neutral-600">
                Active bids without a GBP value
              </dt>
              <dd className="font-bold">{unpriced.length}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-neutral-600">
                Active bids without a dated deadline
              </dt>
              <dd className="font-bold">{undated.length}</dd>
            </div>
          </dl>
          <p className="text-xs text-neutral-500">
            Pipeline and outcome totals include bids with a recorded GBP tender
            value.
          </p>
        </section>
      </div>
    </div>
  );
}
