import { EvaluationCriteria } from "./EvaluationCriteria";
import { enrichTender } from "./enrichTender";
import { TenderDocuments } from "./TenderDocuments";
import { toast } from "@/shared/toast";
export { TenderDocuments };
import {
  reviewDocuments,
  type EvidenceMap,
  type PackFacts,
} from "./reviewDocuments";
import {
  checkTenderFiles,
  documentPath,
  droppedFiles,
  unpackTender,
} from "../../shared/tenderPack";
import { aiAvailable } from "../../shared/ai";
import {
  getSources,
  getSourceText,
  storeSources,
} from "../../shared/sourceStore";
import { TenderLessons, type LossReason } from "./TenderLessons";
import { useRoleAccess } from "../settings/roleAccess";
import { projectTeamSelection } from "../settings/companyMembers";
import { CompanyMemberPicker } from "../settings/CompanyMemberPicker";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, FileText, Sparkles, Upload } from "lucide-react";

export const projectStatuses = [
  "New",
  "In progress",
  "Awaiting outcome",
  "Completed",
] as const;
export const projectPriorities = ["Urgent", "High", "Medium", "Low"] as const;
export type ProjectPriority = (typeof projectPriorities)[number];
export type ProjectStatus = (typeof projectStatuses)[number];

export function participantLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export type TenderRecord = {
  id: string;
  name: string;
  detail: string;
  contact?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  status: string;
};
export type TenderRegister =
  "contractTerms" | "documentChecklist" | "suppliers";

export function isTenderProgress(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 100
  );
}

export type OutcomeAttachment = { name: string; base64: string };

export type Tender = {
  id: string;
  status?: ProjectStatus;
  outcome?: "Won" | "Lost";
  outcomeAttachment?: OutcomeAttachment;
  outcomeNotes?: string;
  lossFeedback?: { reason: LossReason; notes: string };
  estimating?: boolean;
  progress?: number;
  priority?: ProjectPriority;
  registers?: Partial<Record<TenderRegister, TenderRecord[]>>;
  updates?: { id: string; text: string; createdAt: string }[];
  title: string;
  client: string;
  value: string;
  deadline: string;
  scope: string;
  priceQuality?: string;
  socialValue?: string;
  participants: string;
  teamMemberEmails?: string[];
  evidence?: EvidenceMap;
  facts?: PackFacts;
  files: {
    name: string;
    size: number;
    text: string;
    readable: boolean;
    note?: string;
    pages?: number;
    gaps?: number[];
    ocrPages?: number;
    fullTextStored?: boolean;
  }[];
};

const fields = [
  ["title", "Project name"],
  ["client", "Client / contracting authority"],
  ["value", "Project budget"],
  ["deadline", "Submission deadline"],
  ["priceQuality", "Price / Quality"],
  ["socialValue", "Social value"],
  ["scope", "Scope / tender notes"],
] as const;

const steps = [
  "Inspecting files",
  "Finding tender details",
  "Preparing project review",
];
async function prepareTender(
  files: File[],
  progress: (n: number, total: number, file: string) => void,
): Promise<Tender> {
  const { documents, evidence, facts } = await reviewDocuments(files, progress);
  return {
    id: crypto.randomUUID(),
    evidence,
    facts,
    ...projectTeamSelection([]),
    files: documents,
    title: evidence.title?.value ?? "",
    client: evidence.client?.value ?? "",
    value: evidence.value?.value ?? "",
    deadline: evidence.deadline?.value ?? "",
    scope: evidence.scope?.value ?? "",
    priceQuality: evidence.priceQuality?.value ?? "",
    socialValue: evidence.socialValue?.value ?? "",
  };
}

function fullTexts(files: Tender["files"]) {
  return Object.fromEntries(files.map((f) => [f.name, f.text]));
}
function compactFiles(files: Tender["files"]) {
  return files.map((f) => ({
    ...f,
    text: f.text.slice(0, 1200),
    fullTextStored: true,
  }));
}
function TenderOrb() {
  const [videoReady, setVideoReady] = useState(false);
  const reducedMotion = useReducedMotion();
  const assetRoot = "/media/";
  return (
    <div
      className="relative mx-auto mb-5 size-[84px] [display:flow-root]"
      aria-hidden="true"
    >
      <div
        className="relative m-[-30.5px] size-[145px] [display:flow-root]"
        style={{
          maskImage:
            "radial-gradient(closest-side, black 61%, transparent 76%)",
        }}
      >
        <img
          className="absolute inset-0 size-full"
          src={assetRoot + "tender-orb.png"}
          alt=""
        />
        {!reducedMotion && (
          <video
            className={`absolute inset-0 size-full transition-opacity duration-500 ${videoReady ? "opacity-100" : "opacity-0"}`}
            src={
              process.env.NEXT_PUBLIC_TENDER_ORB_VIDEO_URL ||
              assetRoot + "tender-orb.mp4"
            }
            autoPlay
            muted
            loop
            playsInline
            onLoadedData={() => setVideoReady(true)}
            onError={() => setVideoReady(false)}
          />
        )}
      </div>
    </div>
  );
}

export function TenderIntake({
  onBack,
  onCreate,
}: {
  onBack: () => void;
  onCreate: (draft: Tender) => boolean;
}) {
  const { can } = useRoleAccess();
  const manageDocuments = can("manageDocuments");
  const manageTeams = can("manageTeams");
  const [files, setFiles] = useState<File[]>([]);
  const [useAI, setUseAI] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  useEffect(() => {
    void aiAvailable().then(setAiReady);
  }, []);
  const [stage, setStage] = useState<"upload" | "scan" | "review">("upload");
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Tender | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const folder = useRef<HTMLInputElement>(null);
  const importing = useRef(false);
  const [opening, setOpening] = useState(false);
  const [progress, setProgress] = useState("");
  const [fraction, setFraction] = useState(0);
  async function addFiles(incoming: Promise<File[]> | File[]) {
    if (!manageDocuments || importing.current) return;
    importing.current = true;
    setOpening(true);
    setError("");
    try {
      const batch = await unpackTender(await incoming);
      const combined = new Map(
        files.map((file) => [documentPath(file) + ":" + file.size, file]),
      );
      for (const file of batch)
        combined.set(documentPath(file) + ":" + file.size, file);
      const next = [...combined.values()];
      checkTenderFiles(next);
      if (active.current) setFiles(next);
    } catch (e) {
      if (active.current)
        toast.error(
          e instanceof Error ? e.message : "Could not open the tender pack.",
        );
    } finally {
      importing.current = false;
      if (active.current) setOpening(false);
    }
  }

  async function analyse() {
    if (!files.length || stage !== "upload") return;
    setError("");
    setStage("scan");
    setStep(0);
    try {
      setStep(1);
      const result = await prepareTender(files, (n, total, file) => {
        if (active.current) {
          setProgress(n + " / " + total + " · " + file);
          setFraction((n - 1) / total);
        }
      });
      if (useAI) {
        setStep(1);
        try {
          await enrichTender(result, files, setProgress, () => active.current);
        } catch (e) {
          toast.error(
            "Local review is ready. AI review: " +
              (e instanceof Error ? e.message : "unavailable"),
          );
        }
      }
      if (!active.current) return;
      setStep(2);
      setDraft(result);
      setStage("review");
    } catch (error) {
      if (!active.current) return;
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not read the selected files.",
      );
      setStage("upload");
    }
  }

  return (
    <section className="card mx-auto max-w-3xl p-5 sm:p-8">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 flex items-center gap-2 text-sm text-neutral-600"
      >
        <ArrowLeft size={16} /> All projects
      </button>
      <h2 className="font-display text-2xl font-bold">New project</h2>
      {stage === "upload" && aiReady && (
        <label className="my-3 flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={useAI}
            onChange={(e) => setUseAI(e.target.checked)}
          />
          Analyse with OpenAI (large packs send extracted text in batches)
        </label>
      )}
      {error && (
        <p
          role="alert"
          className="my-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
      {stage === "upload" && (
        <>
          {manageDocuments && (
            <>
              <p className="mb-4 text-sm text-neutral-600">
                Upload a ZIP, folder or individual files. AutoTender reads the
                tender instructions and supporting documents to find the project
                details. You can check each source before creating the project.
              </p>
              <input
                ref={picker}
                type="file"
                multiple
                hidden
                onChange={(event) => {
                  addFiles(Array.from(event.currentTarget.files ?? []));
                  event.currentTarget.value = "";
                }}
              />
              <input
                ref={folder}
                type="file"
                hidden
                multiple
                {...{ webkitdirectory: "" }}
                onChange={(e) => {
                  const list = Array.from(e.currentTarget.files ?? []);
                  e.currentTarget.value = "";
                  if (list.length) void addFiles(list);
                }}
              />
              <button
                type="button"
                disabled={opening}
                onClick={() => picker.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  void addFiles(droppedFiles(event.dataTransfer));
                }}
                className={`my-3 block w-full rounded-2xl border-2 border-dashed p-8 text-center ${dragging ? "border-blue-500 bg-blue-50" : "border-neutral-300"}`}
              >
                <Upload className="mx-auto mb-2" />{" "}
                {opening
                  ? "Opening tender pack…"
                  : "Drop a ZIP or tender folder here, or browse files"}
              </button>
              <button
                type="button"
                disabled={opening}
                onClick={() => folder.current?.click()}
                className="mb-3 text-sm font-semibold text-blue-700"
              >
                Choose a folder
              </button>
              {files.length > 0 && (
                <p className="mb-2 text-sm font-semibold">
                  {files.length} documents ready to review
                </p>
              )}
              <ul className="max-h-44 overflow-auto space-y-2">
                {files.map((file, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-3 rounded-xl border border-neutral-200 p-3 text-sm"
                  >
                    <FileText className="size-4 shrink-0" />{" "}
                    <span className="min-w-0 flex-1 break-words">
                      {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFiles(files.filter((_, i) => i !== index));
                        setError("");
                      }}
                      aria-label={`Remove ${file.name}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={opening || !files.length}
                onClick={analyse}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-neutral-800"
              >
                <Sparkles size={16} /> Analyse documents
              </button>
            </>
          )}
          {!opening && !files.length && (
            <button
              type="button"
              className="mt-3 block rounded-xl border border-neutral-200 bg-white px-5 py-3 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
              onClick={() => {
                setError("");
                setDraft({
                  id: crypto.randomUUID(),
                  title: "",
                  client: "",
                  value: "",
                  deadline: "",
                  scope: "",
                  participants: "",
                  files: [],
                });
                setStage("review");
              }}
            >
              Continue without documents
            </button>
          )}
        </>
      )}
      {stage === "scan" && (
        <div
          role="status"
          className="relative mt-4 overflow-hidden rounded-3xl border border-neutral-200 bg-[radial-gradient(ellipse_at_top,#edf4ff_0%,#f7faff_48%,#fff_85%)] p-7 text-neutral-900 sm:p-10"
        >
          <TenderOrb />
          <h3 className="font-display text-center text-lg font-bold tracking-tight">
            Reading tender documents
          </h3>
          <p className="mb-4 text-center text-sm text-neutral-600">
            {progress && <span className="block break-words">{progress}</span>}
            {useAI ? "AI document review" : "Local document review"} ·{" "}
            {files.length} files
          </p>
          <div className="mx-auto mb-6 h-1.5 max-w-sm overflow-hidden rounded-full bg-neutral-200">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#1d4ed8] to-accent"
              initial={false}
              animate={{
                width: `${Math.min(100, fraction * 100)}%`,
              }}
            />
          </div>
          <ul className="mx-auto max-w-sm space-y-3 rounded-2xl border border-neutral-200 bg-white/80 p-4 text-sm">
            {steps.map((label, index) => (
              <li
                key={label}
                className={`flex items-center gap-2 ${index > step ? "text-neutral-500" : ""}`}
              >
                {index < step ? (
                  <Check size={16} />
                ) : (
                  <span
                    className={`size-4 rounded-full border border-current ${index === step ? "motion-safe:animate-pulse border-accent bg-accent" : ""}`}
                  />
                )}
                {label}
              </li>
            ))}
          </ul>
        </div>
      )}
      {stage === "review" && draft && (
        <form
          className="mt-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!draft.title.trim()) {
              setError("Enter a project name.");
              return;
            }
            if (files.length) {
              try {
                await storeSources(draft.id, files, fullTexts(draft.files));
              } catch {
                toast.error(
                  "Could not store the source files on this device. Free some browser storage and try again.",
                );
                return;
              }
            }
            if (
              onCreate({
                ...draft,
                files: compactFiles(draft.files),
                title: draft.title.trim(),
              })
            )
              toast.success("Project created.");
            else
              toast.error(
                "The project could not be saved in this browser. Check available storage.",
              );
          }}
        >
          {draft.files.length > 0 && (
            <div className="mb-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <h3 className="font-display font-bold">Tender pack review</h3>
              <p className="mt-1 text-sm">
                {draft.files.length} documents indexed ·{" "}
                {draft.files.filter((f) => f.readable).length} with text
                extracted · {Object.keys(draft.evidence ?? {}).length} of{" "}
                {fields.length} fields linked to sources
              </p>
              <p className="mt-1 text-xs text-neutral-600">
                {draft.files.reduce((n, f) => n + (f.pages ?? 0), 0)} PDF pages
                checked ·{" "}
                {draft.files.reduce((n, f) => n + (f.ocrPages ?? 0), 0)} pages
                or images with OCR text ·{" "}
                {
                  draft.files.filter((f) => !f.readable || f.gaps?.length)
                    .length
                }{" "}
                documents need review. Search the full extracted text in Tender
                documents.
              </p>
            </div>
          )}
          <p className="mb-4 text-sm text-neutral-600">
            {draft.files.length
              ? "Confirm the details below. Fields marked for review can be completed manually."
              : "Enter the basic project details. Only the project name is required."}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([key, label]) =>
              key === "socialValue" ? null : key === "priceQuality" ? (
                <EvaluationCriteria
                  key={key}
                  tender={draft}
                  onChange={(field, value) =>
                    setDraft({ ...draft, [field]: value })
                  }
                />
              ) : (
                <div
                  key={key}
                  className={`block text-sm font-semibold ${key === "scope" ? "sm:col-span-2" : ""}`}
                >
                  <label htmlFor={"intake-" + key}>{label}</label>
                  {key === "scope" ? (
                    <textarea
                      id={"intake-" + key}
                      placeholder={
                        draft.files.length ? "Review required" : undefined
                      }
                      rows={3}
                      value={draft[key] ?? ""}
                      onChange={(event) =>
                        setDraft({ ...draft, [key]: event.target.value })
                      }
                      className="mt-1 block w-full rounded-xl border border-neutral-300 p-2 font-normal"
                    />
                  ) : (
                    <input
                      id={"intake-" + key}
                      placeholder={
                        draft.files.length ? "Review required" : undefined
                      }
                      required={key === "title"}
                      value={draft[key] ?? ""}
                      onChange={(event) =>
                        setDraft({ ...draft, [key]: event.target.value })
                      }
                      className="mt-1 block w-full rounded-xl border border-neutral-300 p-2 font-normal"
                    />
                  )}
                  {draft.evidence?.[key] && (
                    <details className="mt-1 text-xs font-normal text-neutral-600">
                      <summary className="cursor-pointer text-blue-700">
                        {draft[key] === draft.evidence[key]?.value
                          ? "Source"
                          : "Original source"}{" "}
                        · {draft.evidence[key]?.file.split("/").pop()}
                        {draft.evidence[key]?.page
                          ? " · p. " + draft.evidence[key]?.page
                          : ""}
                        {draft.evidence[key]?.sheet
                          ? " · " + draft.evidence[key]?.sheet
                          : ""}
                      </summary>
                      <p className="mt-1 rounded-lg bg-neutral-50 p-2 whitespace-pre-line">
                        {draft.evidence[key]?.quote}
                      </p>
                    </details>
                  )}
                  {!draft.evidence?.[key] && draft.files.length > 0 && (
                    <span className="mt-1 block text-xs font-normal text-neutral-500">
                      {draft[key]
                        ? "Verify before saving"
                        : "Not found in reviewed text"}
                    </span>
                  )}
                </div>
              ),
            )}
          </div>
          {draft.facts && Object.keys(draft.facts).length > 0 && (
            <details className="my-4 rounded-xl border border-neutral-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Additional tender details ({Object.keys(draft.facts).length})
              </summary>
              <dl className="mt-3 space-y-3">
                {Object.entries(draft.facts).map(([label, f]) => (
                  <div key={label}>
                    <dt className="text-xs text-neutral-600">{label}</dt>
                    <dd className="text-sm">{f.value}</dd>
                    <dd className="text-xs text-neutral-600">
                      {f.file.split("/").pop()}
                      {f.page ? " · p. " + f.page : ""}
                      {f.sheet ? " · " + f.sheet : ""}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {manageTeams && (
            <div className="mt-4">
              <h3 className="mb-2 font-semibold">Project team</h3>
              <CompanyMemberPicker
                selectedEmails={draft.teamMemberEmails ?? []}
                onToggle={([, email]) =>
                  setDraft((current) => {
                    if (!current) return current;
                    const emails = current.teamMemberEmails ?? [];
                    return {
                      ...current,
                      ...projectTeamSelection(
                        emails.includes(email)
                          ? emails.filter((value) => value !== email)
                          : [...emails, email],
                      ),
                    };
                  })
                }
              />
            </div>
          )}
          {draft.files.length > 0 && <TenderDocuments tender={draft} />}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <TenderLessons
              title={draft.title}
              scope={draft.scope}
              client={draft.client}
            />
            <button
              type="submit"
              className="rounded-xl bg-neutral-900 px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-neutral-800"
            >
              Create project
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function AttachTenderFiles({
  tender,
  onSave,
}: {
  tender: Tender;
  onSave: (value: Tender) => boolean;
}) {
  const { can } = useRoleAccess();
  const picker = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  if (!can("manageDocuments")) return null;

  async function updateDocuments(inputs?: File[]) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const previous = await getSources(tender.id);
      const inputsToRead = inputs
        ? (await unpackTender(inputs)).filter(
            (f) =>
              !tender.files.some(
                (v) => v.name === documentPath(f) && v.size === f.size,
              ),
          )
        : previous;
      if (!inputsToRead.length) {
        toast.error(
          inputs
            ? "These documents are already attached."
            : "The original files are unavailable on this device.",
        );
        return;
      }
      const sources = inputs ? [...previous, ...inputsToRead] : previous;
      checkTenderFiles(sources);
      const { documents, evidence, facts } = await reviewDocuments(
        inputsToRead,
        (i, total, name) => {
          if (active.current) setMessage(i + " / " + total + " · " + name);
        },
      );
      if (!active.current) return;
      const updated = new Map(tender.files.map((f) => [f.name, f]));
      for (const f of compactFiles(documents)) updated.set(f.name, f);
      const result: Tender = {
        ...tender,
        files: [...updated.values()],
        facts: { ...facts, ...tender.facts },
        evidence: { ...tender.evidence },
      };
      for (const key of Object.keys(evidence) as (keyof EvidenceMap)[]) {
        const source = evidence[key]!;
        if (!result[key] || result[key] === source.value) {
          result[key] = source.value;
          result.evidence![key] = source;
        }
      }
      const texts = {
        ...(await getSourceText(tender.id)),
        ...fullTexts(documents),
      };
      await storeSources(tender.id, sources, texts);
      if (active.current) {
        if (onSave(result))
          toast.success(documents.length + " documents reviewed.");
        else toast.error("Could not save this review.");
      }
    } catch (e) {
      if (active.current)
        toast.error(
          e instanceof Error ? e.message : "Could not read the source files.",
        );
    } finally {
      // The message line only shows progress while files are read.
      if (active.current) {
        setMessage("");
        setBusy(false);
      }
    }
  }

  return (
    <div className="mt-2">
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length) void updateDocuments(files);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => picker.current?.click()}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200 px-3 text-sm font-semibold text-blue-700 hover:bg-neutral-50"
      >
        <Upload className="size-4" aria-hidden="true" />
        {busy ? "Adding files…" : "Add documents"}
      </button>
      {tender.files.length > 0 && (
        <button
          type="button"
          className="ml-2 text-sm font-semibold text-blue-700"
          disabled={busy}
          onClick={() => void updateDocuments()}
        >
          Reanalyse saved documents
        </button>
      )}
      <p className="my-2 text-xs text-neutral-500">
        Search the full extracted text, including PDF pages and spreadsheet
        rows.
      </p>
      {message && (
        <p className="text-sm" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
