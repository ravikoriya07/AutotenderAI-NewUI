import { PackCoverage } from "./PackCoverage";
import { ProjectDocumentsCard } from "./ProjectDocumentsCard";
import { Assistant } from "../../shared/Assistant";
import { downloadReport } from "../../shared/office";
import { reportRows, savedSummaryFacts } from "./reports";
import { tenderProgress } from "../estimating/work";
import { TenderLessons } from "./TenderLessons";
import { useRoleAccess } from "../settings/roleAccess";
import { useProjectList } from "./useProjectList";
import { useProjectLookup } from "./useProjectLookup";
import { ProjectUnavailable } from "./ProjectUnavailable";
import {
  projectSectionTitles,
  type ProjectSection as ProjectSectionPath,
} from "@/lib/appRoutes";
import type {
  ProjectListItem,
  ProjectListStatus,
} from "../../services/projectService";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock3,
  FileText,
  CircleDollarSign,
  Users,
  Building2,
  Plus,
  Download,
  MessageSquare,
  Eye,
  ClipboardList,
  FileCheck2,
  FileQuestion,
  Target,
  Calculator,
  PenTool,
  FolderOpen,
  Loader2,
  Bell,
} from "lucide-react";
import { CompleteProjectDialog } from "./CompleteProjectDialog";
import { InfoCard } from "./InfoCard";
import { ProjectSection } from "./ProjectSections";

import {
  activePipelineValue,
  projects,
  readTenders,
  readSampleResults,
  saveSampleResults,
  type ProjectResult,
  sampleProjectStatuses,
  tenderStorageKey,
  type Project,
} from "./projectData";
import {
  isTenderProgress,
  TenderIntake,
  TenderDocuments,
  participantLines,
  projectPriorities,
  type ProjectPriority,
  type Tender,
} from "./TenderIntake";
import { TenderWorkspacePanel } from "./TenderWorkspacePanel";
import { PageLoading } from "@/shared/PageLoading";

const BidStudio = lazy(() =>
  import("../bid-studio/BidStudio").then((m) => ({ default: m.BidStudio })),
);
// The tabs on a project's page; Overview is the project's own URL.
const projectTabPaths = {
  Overview: null,
  "Tender Summary": "summary",
  "Contract Review": "contract-review",
  "Missing Documents": "documents",
  "Named Suppliers": "suppliers",
  Team: "team",
  Updates: "updates",
} as const satisfies Record<string, ProjectSectionPath | null>;
type ProjectTabName = keyof typeof projectTabPaths;
const projectTabFor = (section?: ProjectSectionPath): ProjectTabName =>
  (Object.keys(projectTabPaths) as ProjectTabName[]).find(
    (name) => projectTabPaths[name] === section,
  ) ?? "Overview";
// The pages inside Estimating, each at /projects/{id}/estimating/{page}.
const estimatingPagePaths = {
  "Schedule of Works": "estimating/schedule-of-works",
  "Quantity Takeoff": "estimating/quantity-takeoff",
  "Enquiry Management": "estimating/enquiry-management",
  "Bill of Quantities": "estimating/bill-of-quantities",
} as const satisfies Record<string, ProjectSectionPath>;
type EstimatingPage = keyof typeof estimatingPagePaths;
const estimatingPageFor = (section?: ProjectSectionPath) =>
  (Object.keys(estimatingPagePaths) as EstimatingPage[]).find(
    (page) => estimatingPagePaths[page] === section,
  ) ?? null;
const EstimatingStudio = lazy(() =>
  import("../estimating/EstimatingStudio").then((m) => ({
    default: m.EstimatingStudio,
  })),
);
function DetailValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-[10px] text-neutral-400">{label}</span>
      <b className="mt-1 block text-sm">{value}</b>
    </div>
  );
}
type Priority = ProjectPriority;
const samplePriorities: Priority[] = ["High", "Medium", "Low", "Urgent"];
const samplePriorityKey = "autotender-sample-priorities-v1";

function readSamplePriorities(): Priority[] {
  try {
    const saved = JSON.parse(localStorage.getItem(samplePriorityKey) ?? "[]");
    return samplePriorities.map(
      (fallback, i) =>
        projectPriorities.find((value) => value === saved?.[i]) ?? fallback,
    );
  } catch {
    return samplePriorities;
  }
}
const priorityClass: Record<Priority, string> = {
  Low: "bg-emerald-50 text-emerald-700",
  Medium: "bg-amber-50 text-amber-700",
  High: "bg-blue-50 text-blue-700",
  Urgent: "bg-rose-50 text-rose-700",
};
const projectDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
function formatProjectValue(value: number | null) {
  if (value === null) return "";
  if (value >= 1_000_000) return `£${Number((value / 1_000_000).toFixed(1))}m`;
  if (value >= 1_000) return `£${Math.round(value / 1_000)}k`;
  return `£${value}`;
}
// Only list fields exist in the API so far; the rest of the tender stays empty.
function listItemTender(item: ProjectListItem): Tender {
  return {
    id: item.id,
    title: item.title,
    client: item.client ?? "",
    value: formatProjectValue(item.value),
    deadline: item.submissionDate
      ? projectDateFormat.format(new Date(`${item.submissionDate}T00:00:00Z`))
      : "",
    status: item.status,
    priority: item.priority,
    outcome: item.outcome ?? undefined,
    scope: "",
    participants: "",
    files: [],
  };
}
// replace: swap the current history entry (used after creating a project).
export type OpenProjectOptions = { fromList?: boolean; replace?: boolean };
export function Projects({
  archived = false,
  projectId,
  newProject = false,
  onOpenNewProject,
  onCloseNewProject,
  projectSection,
  onOpenProjectSection,
  onArchive,
  onOpenProject,
  onCloseProject,
  onOpenDashboard,
}: {
  archived?: boolean;
  /** The project in the URL (/projects/{id}), if one is open. */
  projectId?: string;
  /** True at /projects/new: the New project screen is open. */
  newProject?: boolean;
  onOpenNewProject: () => void;
  onCloseNewProject: () => void;
  /** The project section in the URL (/projects/{id}/{section}), if any. */
  projectSection?: ProjectSectionPath;
  onOpenProjectSection: (section: ProjectSectionPath | null) => void;
  onArchive: () => void;
  onOpenProject: (id: string, options?: OpenProjectOptions) => void;
  onCloseProject: () => void;
  onOpenDashboard: () => void;
}) {
  const { can } = useRoleAccess();
  const sampleIndex = projects.findIndex((_, i) => projectId === `sample-${i}`);
  const selected = sampleIndex < 0 ? null : sampleIndex;
  const [filter, setFilter] = useState("All");
  const outcomeFilters = ["All", "Won", "Lost"] as const;
  const [outcomeFilter, setOutcomeFilter] =
    useState<(typeof outcomeFilters)[number]>("All");
  const projectList = useProjectList(
    archived
      ? "Completed"
      : filter === "All"
        ? undefined
        : (filter as ProjectListStatus),
    archived && outcomeFilter !== "All" ? outcomeFilter : undefined,
  );
  const [priorities, setPriorities] = useState(readSamplePriorities);
  const [sampleResults, setSampleResults] = useState(readSampleResults);
  const [tenders, setTenders] = useState(readTenders);
  // Projects opened from the list; a link opened directly is looked up.
  const [openedItems, setOpenedItems] = useState<
    Record<string, ProjectListItem>
  >({});
  const localTender = projectId
    ? tenders.find(({ id }) => id === projectId)
    : undefined;
  const knownItem = projectId ? openedItems[projectId] : undefined;
  const lookup = useProjectLookup(
    projectId && selected === null && !localTender && !knownItem
      ? projectId
      : null,
  );
  const apiItem = knownItem ?? lookup.item;
  const apiTender = useMemo(
    () => (apiItem ? listItemTender(apiItem) : null),
    [apiItem],
  );
  const activeTender = localTender ?? apiTender;
  const openTitle =
    selected !== null ? projects[selected][0] : activeTender?.title;
  useEffect(() => {
    if (!openTitle) return;
    document.title = projectSection
      ? `${projectSectionTitles[projectSection]} · ${openTitle} · AutoTender AI`
      : `${openTitle} · AutoTender AI`;
  }, [openTitle, projectSection]);
  if (newProject && can("createProjects"))
    return (
      <TenderIntake
        onBack={onCloseNewProject}
        onCreate={(tender) => {
          if (
            !can("createProjects") ||
            (tender.participants.trim() && !can("manageTeams")) ||
            (tender.files.length && !can("manageDocuments"))
          )
            return false;
          const next = [...tenders, tender];
          try {
            localStorage.setItem(tenderStorageKey, JSON.stringify(next));
          } catch {
            return false;
          }
          setTenders(next);
          setFilter("All");
          onOpenProject(tender.id, { replace: true });
          return true;
        }}
      />
    );
  if (activeTender)
    return (
      <ProjectDetail
        key={activeTender.id}
        section={projectSection}
        onOpenSection={onOpenProjectSection}
        project={[
          activeTender.title,
          activeTender.client || "No client specified",
          activeTender.value || "—",
          0,
          activeTender.deadline || "—",
        ]}
        status={activeTender.status ?? "New"}
        priority={activeTender.priority ?? "Medium"}
        team={participantLines(activeTender.participants).length}
        tender={activeTender}
        onSaveTender={
          tenders.some(({ id }) => id === activeTender.id)
            ? (updated) => {
                if (
                  updated.status === "Completed" &&
                  updated.outcome !== "Won" &&
                  updated.outcome !== "Lost"
                )
                  return false;
                const previous = activeTender;
                if (
                  updated.outcomeAttachment !== previous.outcomeAttachment &&
                  (!can("editProjects") || !can("manageDocuments"))
                )
                  return false;
                if (
                  updated.progress !== previous.progress &&
                  (!can("editProjects") || !isTenderProgress(updated.progress))
                )
                  return false;
                if (
                  (
                    [
                      "title",
                      "client",
                      "value",
                      "deadline",
                      "scope",
                      "priceQuality",
                      "socialValue",
                      "status",
                      "outcome",
                      "lossFeedback",
                      "outcomeNotes",
                      "estimating",
                    ] as const
                  ).some((key) => updated[key] !== previous[key]) &&
                  !can("editProjects")
                )
                  return false;
                if (
                  updated.priority !== previous.priority &&
                  !can("changePriority")
                )
                  return false;
                if (updated.updates !== previous.updates && !can("postUpdates"))
                  return false;
                if (
                  (updated.participants !== previous.participants ||
                    updated.teamMemberEmails !== previous.teamMemberEmails) &&
                  !can("manageTeams")
                )
                  return false;
                if (
                  (updated.files !== previous.files ||
                    updated.registers?.documentChecklist !==
                      previous.registers?.documentChecklist) &&
                  !can("manageDocuments")
                )
                  return false;
                if (
                  updated.registers?.contractTerms !==
                    previous.registers?.contractTerms &&
                  !can("reviewContracts")
                )
                  return false;
                if (
                  updated.registers?.suppliers !==
                    previous.registers?.suppliers &&
                  !can("manageSuppliers")
                )
                  return false;
                const next = tenders.map((item) =>
                  item.id === updated.id ? updated : item,
                );
                try {
                  localStorage.setItem(tenderStorageKey, JSON.stringify(next));
                } catch {
                  return false;
                }
                setTenders(next);
                return true;
              }
            : undefined
        }
        onBack={onCloseProject}
      />
    );
  if (projectId && selected === null)
    return (
      <ProjectUnavailable
        projectId={projectId}
        status={
          lookup.status === "error"
            ? "error"
            : lookup.status === "loading"
              ? "loading"
              : "missing"
        }
        onRetry={lookup.retry}
        onBack={onCloseProject}
        onDashboard={onOpenDashboard}
      />
    );
  const statuses = sampleProjectStatuses.map((status, index) =>
    sampleResults[index]?.outcome
      ? "Completed"
      : sampleResults[index]?.submitted
        ? "Awaiting outcome"
        : status,
  );
  const teams = [5, 8, 4, 6];
  if (selected !== null)
    return (
      <ProjectDetail
        project={projects[selected]}
        section={projectSection}
        onOpenSection={onOpenProjectSection}
        status={statuses[selected]}
        priority={priorities[selected]}
        onChangePriority={(priority) => {
          if (!can("changePriority")) return false;
          const next = priorities.map((value, i) =>
            i === selected ? priority : value,
          );
          try {
            localStorage.setItem(samplePriorityKey, JSON.stringify(next));
          } catch {
            return false;
          }
          setPriorities(next);
          return true;
        }}
        result={sampleResults[selected]}
        onSubmitTender={() => {
          if (!can("editProjects")) return false;
          const next = {
            ...sampleResults,
            [selected]: { ...sampleResults[selected], submitted: true },
          };
          if (!saveSampleResults(next)) return false;
          setSampleResults(next);
          return true;
        }}
        onComplete={(result) => {
          if (
            !can("editProjects") ||
            (result.outcome !== "Won" && result.outcome !== "Lost")
          )
            return false;
          const next = {
            ...sampleResults,
            [selected]: { ...sampleResults[selected], ...result },
          };
          if (!saveSampleResults(next)) return false;
          setSampleResults(next);
          return true;
        }}
        team={teams[selected]}
        onBack={onCloseProject}
      />
    );
  const filters = ["All", "New", "In progress", "Awaiting outcome"];
  const count = (status: string) =>
    statuses.filter((item) => item === status).length +
    tenders.filter((item) => (item.status ?? "New") === status).length;
  // The server decides which projects belong to each tab.
  const items = projectList.projects.map((project) => ({
    project,
    tender: listItemTender(project),
  }));
  return (
    <div>
      {!archived && <Assistant focus="" />}
      {archived ? (
        <section className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-display text-lg font-bold">
              Completed projects
            </h2>
            <p className="text-xs text-neutral-500">
              {items.length} shown · {count("Completed")} completed
            </p>
          </div>
          <button
            type="button"
            className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold"
            onClick={onArchive}
          >
            Back to active projects
          </button>
          <div
            role="group"
            aria-label="Filter by tender outcome"
            className="flex w-full flex-wrap gap-1.5 border-t border-neutral-100 pt-3"
          >
            {outcomeFilters.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === outcomeFilter}
                onClick={() => setOutcomeFilter(value)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold ${value === outcomeFilter ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100"}`}
              >
                {value}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <ProjectStat
              label="Current tender value"
              value={new Intl.NumberFormat("en-GB", {
                style: "currency",
                currency: "GBP",
                maximumFractionDigits: 0,
              }).format(activePipelineValue(tenders))}
              note={`Across ${count("New") + count("In progress")} active projects`}
            />
            <ProjectStat
              label="New"
              value={String(count("New"))}
              note="Awaiting initial review"
            />
            <ProjectStat
              label="In progress"
              value={String(count("In progress"))}
              note="Currently being prepared"
            />
            <button
              className="text-left"
              onClick={() => setFilter("Awaiting outcome")}
            >
              <ProjectStat
                label="Awaiting outcome"
                value={String(count("Awaiting outcome"))}
                note="Submitted to the client"
              />
            </button>
            <ProjectStat
              label="Completed"
              value={String(count("Completed"))}
              note="Won and lost tenders"
            />
          </section>
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-3">
            <div className="flex min-w-0 flex-wrap gap-1">
              {filters.map((f) => (
                <button
                  onClick={() => setFilter(f)}
                  className={`relative rounded-xl px-3.5 py-2 text-[11px] font-semibold ${filter === f ? "text-white" : "text-neutral-500"}`}
                  key={f}
                >
                  {filter === f && (
                    <motion.i
                      layoutId="redesign-filter"
                      className="absolute inset-0 rounded-xl bg-neutral-900"
                    />
                  )}
                  <span className="relative z-10">{f}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onArchive}
              className="ml-auto rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold hover:bg-neutral-50"
            >
              Completed projects
            </button>
            {can("createProjects") && (
              <button
                type="button"
                onClick={onOpenNewProject}
                className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                <Plus className="size-4" />
                New project
              </button>
            )}
          </div>
        </>
      )}
      {projectList.done && !items.length && (
        <p className="card p-5 text-sm text-neutral-500">
          {archived
            ? outcomeFilter === "All"
              ? "No completed projects yet."
              : "No completed projects match this outcome."
            : "No active projects in this view."}
        </p>
      )}
      <motion.div layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(({ project: item, tender }) => {
          const title = tender.title;
          const client = tender.client || "Client not specified";
          const value = tender.value || "—";
          const deadline = tender.deadline || "—";
          const members = item.membersCount;
          return (
            <motion.button
              layout
              whileHover={{ y: -3 }}
              type="button"
              onClick={() => {
                setOpenedItems((opened) => ({ ...opened, [item.id]: item }));
                onOpenProject(item.id, { fromList: true });
              }}
              className="card flex min-w-0 flex-col p-5 text-left hover:border-accent"
              key={item.id}
            >
              <div className="flex gap-2">
                <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-semibold">
                  {item.status}
                </span>
                {item.status === "Completed" && item.outcome && (
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.outcome === "Won" ? "bg-emerald-50 text-emerald-700" : item.outcome === "Lost" ? "bg-rose-50 text-rose-700" : "bg-neutral-100 text-neutral-600"}`}
                  >
                    {item.outcome}
                  </span>
                )}
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${priorityClass[item.priority]}`}
                >
                  {item.priority}
                </span>
              </div>
              <h3 className="font-display mb-1 mt-4 break-words text-sm">
                {title}
              </h3>
              <p className="flex items-center gap-1.5 break-words text-[11px] text-neutral-400">
                <Building2 className="size-3 shrink-0" />
                {client}
              </p>
              <div className="mt-5 grid w-full grid-cols-2 gap-4 break-words border-t border-neutral-100 pt-4">
                <DetailValue label="Opportunity value" value={value} />
                <DetailValue label="Submission date" value={deadline} />
              </div>
              <div className="mt-auto flex w-full justify-between pt-5">
                <span className="flex items-center gap-2 text-[10px] text-neutral-500">
                  <Users className="size-4" />
                  {members} {members === 1 ? "member" : "members"}
                </span>
                <b className="flex items-center gap-1 text-[10px]">
                  Open <ArrowUpRight className="size-3" />
                </b>
              </div>
            </motion.button>
          );
        })}
      </motion.div>
      {projectList.error ? (
        <p
          role="alert"
          className="card mt-4 flex flex-wrap items-center gap-3 p-5 text-sm text-neutral-500"
        >
          Could not load projects.
          <button
            type="button"
            onClick={projectList.retry}
            className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-900 hover:bg-neutral-50"
          >
            Try again
          </button>
        </p>
      ) : (
        !projectList.done && (
          <LoadMoreProjects
            key={projectList.page}
            label={
              projectList.page ? "Loading more projects…" : "Loading projects…"
            }
            onLoad={projectList.loadMore}
          />
        )
      )}
    </div>
  );
}
function LoadMoreProjects({
  label,
  onLoad,
}: {
  label: string;
  onLoad: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadRef.current();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      role="status"
      className="flex items-center justify-center gap-2 py-6 text-[11px] text-neutral-500"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}
function ProjectDetail({
  project,
  section,
  onOpenSection,
  status,
  priority,
  team,
  tender,
  onSaveTender,
  result,
  onComplete,
  onChangePriority,
  onSubmitTender,
  onBack,
}: {
  project: Project;
  section?: ProjectSectionPath;
  onOpenSection: (section: ProjectSectionPath | null) => void;
  status: string;
  priority: Priority;
  team: number;
  tender?: Tender;
  onSaveTender?: (draft: Tender) => boolean;
  result?: ProjectResult;
  onComplete?: (value: ProjectResult) => boolean;
  onChangePriority?: (value: Priority) => boolean;
  onSubmitTender?: () => boolean;
  onBack: () => void;
}) {
  const { can } = useRoleAccess();
  // The open tab comes from the URL (/projects/{id}/{tab}).
  const tab = projectTabFor(section);
  const setTab = (name: ProjectTabName) => onOpenSection(projectTabPaths[name]);
  const [fullFacts, setFullFacts] = useState<Tender["facts"]>();
  useEffect(() => {
    if (!tender || tab !== "Tender Summary" || !can("viewSummary")) return;
    let active = true;
    void savedSummaryFacts(tender).then((facts) => {
      if (active) setFullFacts(facts);
    });
    return () => {
      active = false;
    };
  }, [tab, tender, can]);
  const [completionOpen, setCompletionOpen] = useState(false);
  const currentResult = tender ?? result;
  const canComplete = can("editProjects") && !!(onSaveTender || onComplete);
  const [priorityError, setPriorityError] = useState(false);
  // The full-screen studio comes from the URL (/projects/{id}/{section}).
  const studio =
    section === "bid-writing"
      ? "bid"
      : section === "estimating" || estimatingPageFor(section)
        ? "estimating"
        : null;
  const [actionError, setActionError] = useState("");
  const [, refreshProgress] = useState(0);
  const projectId = tender?.id ?? "sample-" + projects.indexOf(project);

  useEffect(() => {
    const refresh = () => refreshProgress((n) => n + 1);
    window.addEventListener("tender-work", refresh);
    return () => window.removeEventListener("tender-work", refresh);
  }, []);
  const lessonContext = {
    id: tender?.id ?? `sample-${projects.indexOf(project)}`,
    title: project[0],
    client: project[1],
    scope: tender?.scope ?? "",
  };
  if (studio === "bid" && can("editBids"))
    return (
      <>
        <Suspense fallback={<PageLoading label="Loading Bid Studio…" />}>
          <BidStudio project={project[0]} onBack={() => onOpenSection(null)} />
        </Suspense>
        <div className="fixed bottom-16 right-4 z-40 sm:bottom-5 sm:right-6">
          <TenderLessons {...lessonContext} section="Bid Writing" />
        </div>
      </>
    );
  if (studio === "estimating" && can("estimate"))
    return (
      <Suspense fallback={<PageLoading label="Loading estimating…" />}>
        <EstimatingStudio
          onBack={() => onOpenSection(null)}
          project={lessonContext}
          section={estimatingPageFor(section)}
          onSection={(page) =>
            onOpenSection(
              page && page in estimatingPagePaths
                ? estimatingPagePaths[page as EstimatingPage]
                : "estimating",
            )
          }
        />
      </Suspense>
    );
  const tabs = tender
    ? ([
        ["Overview", Eye],
        ["Tender Summary", ClipboardList],
        ["Contract Review", FileCheck2],
        ["Missing Documents", FileQuestion],
        ["Named Suppliers", Building2],
        ["Team", Users],
        ["Updates", MessageSquare],
      ] as const)
    : ([
        ["Overview", Eye],
        ["Tender Summary", ClipboardList],
        ["Contract Review", FileCheck2],
        ["Missing Documents", FileQuestion],
        ["Named Suppliers", Building2],
      ] as const);
  const visibleTabs = tabs.filter(([name]) => {
    switch (name) {
      case "Tender Summary":
        return can("viewSummary");
      case "Updates":
        return can("viewUpdates");
      case "Contract Review":
        return can("viewContracts");
      case "Missing Documents":
        return can("viewDocuments");
      case "Named Suppliers":
        return can("viewSuppliers");
      case "Team":
        return can("viewTeam");
      default:
        return true;
    }
  });
  const [price, quality] = (
    tender ? (tender.priceQuality ?? "") : "60 / 40"
  ).split("/");
  const evaluationWeights = [price, quality, tender?.socialValue]
    .map((value) => value?.trim() || "—")
    .join(" / ");
  const currentTab = visibleTabs.some(([name]) => name === tab)
    ? tab
    : "Overview";
  return (
    <div className="relative z-10 min-h-screen pt-5">
      {currentTab === "Overview" && <Assistant focus={projectId} />}
      <div className="mb-3 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 border-0 bg-transparent text-[11px] font-semibold text-neutral-500"
        >
          <ArrowLeft className="size-4" />
          All projects
        </button>
        <div className="flex flex-wrap justify-end gap-2">
          {actionError && <span role="alert">{actionError}</span>}
          {canComplete &&
            status !== "Completed" &&
            status !== "Awaiting outcome" && (
              <button
                className="action-secondary"
                onClick={() => {
                  const ok =
                    tender && onSaveTender
                      ? onSaveTender({
                          ...tender,
                          status: "Awaiting outcome",
                          estimating: false,
                        })
                      : onSubmitTender?.();
                  setActionError(ok ? "" : "Could not save the submission.");
                }}
              >
                Mark as submitted
              </button>
            )}
          {canComplete && (
            <button
              type="button"
              onClick={() => setCompletionOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold hover:border-accent"
            >
              <FileCheck2 className="size-4" />
              {status === "Completed" ? "Edit outcome" : "Record outcome"}
            </button>
          )}
          {tender && can("postUpdates") && (
            <button
              type="button"
              onClick={() => setTab("Updates")}
              className="flex items-center gap-2 rounded-xl bg-neutral-900 px-3 py-2 text-[10px] font-semibold text-white"
            >
              <MessageSquare className="size-4" /> Add update
            </button>
          )}
        </div>
      </div>
      {completionOpen && canComplete && (
        <CompleteProjectDialog
          title={project[0]}
          existing={currentResult}
          onClose={() => setCompletionOpen(false)}
          onSave={(value) => {
            if (!can("editProjects")) return false;
            return tender && onSaveTender
              ? onSaveTender({
                  ...tender,
                  ...value,
                  status: "Completed",
                  estimating: undefined,
                })
              : (onComplete?.(value) ?? false);
          }}
        />
      )}
      <section className="card p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {can("changePriority") && (onSaveTender || onChangePriority) ? (
                <label className="flex items-center gap-2 text-xs font-semibold">
                  Priority
                  <select
                    aria-label="Project priority"
                    disabled={!can("changePriority")}
                    value={priority}
                    className={`rounded-lg border border-neutral-200 px-2 py-1 text-xs ${priorityClass[priority]}`}
                    onChange={(event) => {
                      if (!can("changePriority")) return;
                      const value = projectPriorities.find(
                        (option) => option === event.currentTarget.value,
                      );
                      if (!value) return;
                      const saved =
                        tender && onSaveTender
                          ? onSaveTender({ ...tender, priority: value })
                          : onChangePriority?.(value);
                      setPriorityError(!saved);
                    }}
                  >
                    {projectPriorities.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${priorityClass[priority]}`}
                >
                  {priority}
                </span>
              )}
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-semibold">
                {status}
              </span>
              {currentResult?.outcome && (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${currentResult.outcome === "Won" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                >
                  {currentResult.outcome}
                </span>
              )}
              <span
                className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold"
                title="Updated from completed tender tasks"
              >
                Progress{" "}
                {tenderProgress(
                  projectId,
                  status,
                  tender?.progress ?? result?.progress ?? project[3],
                  tender?.files.length,
                  tender?.registers?.contractTerms?.length,
                )}
                %
              </span>
            </div>
            {priorityError && (
              <p role="alert" className="text-xs text-rose-700">
                Could not save priority.
              </p>
            )}
            <h1 className="font-display mb-2 mt-4 text-2xl [overflow-wrap:anywhere]">
              {project[0]}
            </h1>
            <p className="flex items-center gap-2 text-xs text-neutral-500">
              <Building2 className="size-4" />
              {project[1]}
            </p>
          </div>
          {can("viewTeam") && (
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-neutral-400">Team</span>
              <div className="flex -space-x-2">
                {(tender
                  ? participantLines(tender.participants).map((entry) =>
                      entry
                        .split(" — ")[0]
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((word) => word[0])
                        .join("")
                        .toUpperCase(),
                    )
                  : ["RV", "MK", "AL", "JS"]
                )
                  .slice(0, Math.min(team, 4))
                  .map((x, index) => (
                    <i
                      className="grid size-9 place-items-center rounded-full border-2 border-white bg-neutral-900 text-[9px] font-bold not-italic text-white"
                      key={index}
                    >
                      {x}
                    </i>
                  ))}
              </div>
            </div>
          )}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-neutral-100 pt-5 sm:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
          <InfoCard
            label="Project value"
            value={project[2]}
            icon={CircleDollarSign}
          />
          <InfoCard
            label="Price / Quality / Social Value"
            value={evaluationWeights}
            icon={Target}
          />
          {tender && (
            <InfoCard label="Participants" value={String(team)} icon={Users} />
          )}
          <InfoCard label="Return date" value={project[4]} icon={Clock3} />
          {tender ? (
            <InfoCard
              label="Tender documents"
              value={String(tender.files.length)}
              icon={FileText}
            />
          ) : (
            <InfoCard label="Time remaining" value="5 days" icon={Clock3} />
          )}
        </div>
        {can("viewDocuments") && currentResult?.outcomeAttachment && (
          <a
            className="mt-4 inline-flex max-w-full items-center gap-2 break-all text-xs font-semibold text-blue-700 hover:underline"
            href={`data:application/octet-stream;base64,${currentResult.outcomeAttachment.base64}`}
            download={currentResult.outcomeAttachment.name}
          >
            <Download className="size-4 shrink-0" aria-hidden="true" />
            Outcome attachment: {currentResult.outcomeAttachment.name}
          </a>
        )}
        <div className="mt-6">
          <h3 className="font-display text-sm">Project description</h3>
          <p className="max-w-5xl text-xs leading-6 text-neutral-500">
            {tender
              ? tender.scope || "No scope added yet."
              : "A comprehensive tender covering design, construction and delivery services. This workspace brings commercial inputs, quality responses, contract review and supplier information together for a coordinated submission."}
          </p>
        </div>
      </section>
      <div className="my-4 flex gap-1 overflow-x-auto rounded-2xl border border-neutral-200 bg-white p-1.5">
        {visibleTabs.map(([name, Icon]) => (
          <button
            onClick={() => setTab(name)}
            className={`relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-[11px] font-semibold ${currentTab === name ? "text-white" : "text-neutral-500"}`}
            key={name}
          >
            {currentTab === name && (
              <motion.i
                layoutId="redesign-tab"
                className="absolute inset-0 rounded-xl bg-neutral-900"
              />
            )}
            <Icon className="relative z-10 size-4" />
            <span className="relative z-10">
              {name === "Missing Documents" && !can("manageDocuments")
                ? "Tender Documents"
                : name}
            </span>
          </button>
        ))}
      </div>
      <div key={currentTab} className="project-tab-content">
        {(currentTab === "Tender Summary" ||
          currentTab === "Contract Review") && (
          <div className="mb-3 flex justify-end gap-2">
            {(["xlsx", "docx"] as const).map((format) => (
              <button
                key={format}
                className="action-secondary"
                onClick={async () =>
                  downloadReport(
                    project[0] + " - " + currentTab,
                    reportRows(
                      project,
                      tender,
                      status,
                      currentTab,
                      can("viewSummary"),
                      tender && can("viewSummary")
                        ? await savedSummaryFacts(tender)
                        : undefined,
                    ),
                    format,
                  )
                }
              >
                Download {format === "xlsx" ? "Excel" : "Word"}
              </button>
            ))}
          </div>
        )}
        {currentTab === "Overview" ? (
          <OverviewGrid
            tender={tender}
            onSaveTender={onSaveTender}
            onTab={setTab}
            onOpenBidStudio={() => onOpenSection("bid-writing")}
            onOpenEstimating={() => onOpenSection("estimating")}
          />
        ) : currentTab === "Missing Documents" &&
          tender &&
          !can("manageDocuments") ? (
          <section className="card p-5">
            <PackCoverage tender={tender}>
              {tender.registers?.documentChecklist
                ?.filter((r) => !/^(index:|return:)/.test(r.id))
                .map((r) => (
                  <p className="my-2 text-sm" key={r.id}>
                    <b>{r.name}</b> · {r.status}
                    <br />
                    {r.detail}
                  </p>
                ))}
              <TenderDocuments tender={tender} />
            </PackCoverage>
          </section>
        ) : tender && onSaveTender ? (
          <TenderWorkspacePanel
            fullFacts={fullFacts}
            key={currentTab}
            tab={currentTab}
            tender={tender}
            onSave={onSaveTender}
          />
        ) : (
          <ProjectSection tab={currentTab} project={project} />
        )}
      </div>
      {(currentTab === "Updates" || currentTab === "Tender Summary") && (
        <div className="fixed bottom-16 right-4 z-40 sm:bottom-5 sm:right-6">
          <TenderLessons {...lessonContext} section="Bid Administration" />
        </div>
      )}
    </div>
  );
}
function OverviewGrid({
  tender,
  onTab,
  onOpenBidStudio,
  onOpenEstimating,
  onSaveTender,
}: {
  tender?: Tender;
  onTab: (tab: ProjectTabName) => void;
  onOpenBidStudio: () => void;
  onOpenEstimating: () => void;
  onSaveTender?: (tender: Tender) => boolean;
}) {
  const { can } = useRoleAccess();
  const actions = [
    [Calculator, "Estimating", "text-blue-600 bg-blue-50", "estimate"],
    [
      Bell,
      "Bid Administration",
      "text-blue-600 bg-blue-50",
      tender ? "viewUpdates" : "viewSummary",
    ],
    [PenTool, "Bid Writing", "text-violet-600 bg-violet-50", "editBids"],
    [FolderOpen, "Tender Documents", "text-sky-600 bg-sky-50", "viewDocuments"],
  ] as const;
  const visibleActions = actions.filter(([, , , permission]) =>
    can(permission),
  );
  return (
    <div className="space-y-4">
      {visibleActions.length > 0 && (
        <section>
          <h3 className="font-display mb-3 mt-0 text-sm">Project actions</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {visibleActions.map(([Icon, label, colour]) => (
              <motion.button
                onClick={() =>
                  label === "Bid Writing"
                    ? onOpenBidStudio()
                    : label === "Estimating"
                      ? onOpenEstimating()
                      : onTab(
                          label === "Tender Documents"
                            ? "Missing Documents"
                            : tender
                              ? "Updates"
                              : "Tender Summary",
                        )
                }
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                className="card group flex min-h-28 flex-col items-start justify-between p-5 text-left"
                key={label}
              >
                <Icon className={`size-6 rounded-lg p-1 ${colour}`} />
                <div className="flex w-full items-center justify-between">
                  <b className="text-sm">{label}</b>
                  <ArrowUpRight className="size-4 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-neutral-900" />
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {can("viewDocuments") &&
          (tender ? (
            <ProjectDocumentsCard tender={tender} onSave={onSaveTender} />
          ) : (
            <section className="card p-5">
              <h3 className="font-display mt-0 text-sm">Recent documents</h3>
              {[
                ["Technical Specifications.pdf", "2.4 MB"],
                ["Architectural Drawings.dwg", "15.2 MB"],
                ["Bill of Quantities.xlsx", "890 KB"],
                ["Site Survey Report.pdf", "3.1 MB"],
              ].map((x, index) => (
                <div
                  className="mt-2 flex items-center gap-3 rounded-xl bg-neutral-50 p-3"
                  key={index}
                >
                  <FileText className="size-4" />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[11px]">{x[0]}</b>
                    <span className="text-[9px] text-neutral-400">{x[1]}</span>
                  </div>
                  <Download className="size-4 text-neutral-400" />
                </div>
              ))}
            </section>
          ))}
        {can("viewUpdates") && (
          <section className="card p-5">
            <h3 className="font-display mt-0 text-sm">Recent activity</h3>
            {tender && !tender.updates?.length && (
              <p className="text-xs text-neutral-500">No updates posted yet.</p>
            )}
            {(tender
              ? (tender.updates ?? [])
                  .slice(0, 4)
                  .map((update) => [
                    update.text,
                    new Date(update.createdAt).toLocaleDateString("en-GB"),
                  ])
              : [
                  ["Document uploaded", "Technical Specifications.pdf"],
                  ["Contract reviewed", "2 clauses require attention"],
                  ["Comment added", "Clarification requested"],
                  ["Deadline updated", "Return date confirmed"],
                ]
            ).map((x, i) => (
              <div
                className="flex gap-3 border-b border-neutral-100 py-3 last:border-0"
                key={i}
              >
                <i
                  className={`mt-1 size-2 rounded-full ${i === 1 ? "bg-amber-500" : i === 2 ? "bg-violet-500" : "bg-blue-500"}`}
                />
                <div>
                  <b className="block text-[11px]">{x[0]}</b>
                  <span className="text-[9px] text-neutral-400">{x[1]}</span>
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
function ProjectStat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="card p-4">
      <span className="text-[11px] text-neutral-500">{label}</span>
      <b className="font-display my-2 block text-xl">{value}</b>
      <small className="text-[10px] text-neutral-400">{note}</small>
    </div>
  );
}
