import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  defaultInputs,
  evalExpr,
  initialState,
  issueOpen,
  liveItems,
  qtyOf,
  statusOf,
} from "./engine";
import { EXAMPLE_PROJECT } from "./example";
import { runSelfTests, type TestRow } from "./selfTests";
import type {
  BoqProject,
  BoqState,
  IssueDecision,
  Status,
  View,
} from "./types";

/**
 * The Bill of Quantities session: uploaded documents, processing, the loaded
 * project and the estimator's changes. Held in memory like the prototype, so a
 * refresh starts again.
 */

export type DocRole = "drawing" | "spec" | "ignore";
export type Tone = "" | "muted" | "ok" | "warn" | "bad";

export type BoqDoc = {
  file?: File;
  name: string;
  size: number;
  ext: string;
  role: DocRole;
  readable: boolean;
  /** One of the 9 Tynan Close example files (processed from saved results). */
  known: boolean;
  status: { text: string; tone: Tone };
};

/** w = warning, e = error, g = done. */
export type LogLine = { time: string; text: string; tone?: "w" | "e" | "g" };

export type BgStatus = { text: string; pct: number; done: boolean };

export type Toast = { content: ReactNode; id: number };

export type Highlight = { els: string[]; conflict: boolean };
const noHighlight: Highlight = { els: [], conflict: false };

export const noProjectText =
  "No project loaded – upload a drawing and a specification to start";

const EXAMPLE_DOCS: Omit<BoqDoc, "status">[] = [
  {
    name: "LAS_Dwg_-_9_Tynan_Close.pdf",
    size: 433396,
    ext: "pdf",
    role: "drawing",
    readable: true,
    known: true,
  },
  {
    name: "03._Lot_2_-_LAS_Works_Specification_final.docx",
    size: 119278,
    ext: "docx",
    role: "spec",
    readable: true,
    known: true,
  },
];

export const fmtSize = (b: number) =>
  b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB";

/** Role and readability from the file name, as in the prototype. */
export function classify(f: File): Omit<BoqDoc, "status"> {
  const n = f.name.toLowerCase(),
    ext = n.split(".").pop() || "";
  const readable = ["pdf", "docx", "png", "jpg", "jpeg", "webp"].includes(ext);
  let role: DocRole = "drawing";
  if (ext === "docx" || ext === "doc") role = "spec";
  else if (
    ext === "pdf" &&
    /spec|requirement|employer|prelim|\bers?\b|schedule of works|scope/.test(n)
  )
    role = "spec";
  if (!readable) role = "ignore";
  const known =
    (role === "drawing" && (/tynan/.test(n) || f.size === 433396)) ||
    (role === "spec" &&
      (/las_works_specification|lot_2/.test(n) || f.size === 119278));
  return { file: f, name: f.name, size: f.size, ext, role, readable, known };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toLocaleTimeString();

export type BoqTabId =
  "upload" | "inputs" | "schedule" | "review" | "spec" | "tests";

export type StatusFilter = Status | "all";

/** The query email as the estimator left it; sig is what it was drafted from. */
export type EmailDraft = {
  sig: string;
  subject: string;
  body: string;
  edited: boolean;
};

export type PushMsg = { ok: boolean; text: string };

export function useBoqSession(goTab: (tab: BoqTabId) => void) {
  const toTab = useRef(goTab);
  useEffect(() => {
    toTab.current = goTab;
  });
  const [project, setProject] = useState<BoqProject>(EXAMPLE_PROJECT);
  const [state, setState] = useState<BoqState>(() =>
    initialState(EXAMPLE_PROJECT),
  );
  const [view, setView] = useState<View>("nrm2");
  const [tests, setTests] = useState<TestRow[]>(() =>
    runSelfTests(EXAMPLE_PROJECT, initialState(EXAMPLE_PROJECT), "nrm2"),
  );
  const [docs, setDocs] = useState<BoqDoc[]>([]);
  const [log, setLog] = useState<LogLine[]>([]);
  const [bg, setBg] = useState<BgStatus | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [processing, setProcessing] = useState(false);
  const [ran, setRan] = useState(false);
  const [projSub, setProjSub] = useState(noProjectText);
  const [ready, setReady] = useState<ReactNode>(null);
  /** Newest first: "time · what changed". */
  const [audit, setAudit] = useState<string[]>([]);
  /** Drawing regions lit on both drawings; conflict lights them red. */
  const [highlight, setHighlight] = useState<Highlight>(noHighlight);
  const [showAll, setShowAll] = useState(false);
  /** The schedule line open in Item detail. */
  const [sel, setSel] = useState<string | null>(null);
  /** Sheet and zoom of the drawing on the Inputs tab. */
  const [inputsSheet, setInputsSheet] = useState<string | null>(null);
  const [inputsZoom, setInputsZoom] = useState(1);
  /** Sheet shown on Drawing location (Schedule tab). */
  const [locSheet, setLocSheet] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  /** Schedule lines whose quantity just changed, to flash them. */
  const [flash, setFlash] = useState<string[]>([]);
  /** A spec clause to show on the Spec clauses tab. */
  const [specFocus, setSpecFocus] = useState<{ id: string; n: number } | null>(
    null,
  );
  /** Category shown on the Spec clauses tab. */
  const [specCat, setSpecCat] = useState("all");
  /** Bumped when inputs change from outside the Inputs table. */
  const [inputsRev, setInputsRev] = useState(0);
  /** Result of Push approved items to pricing. */
  const [pushMsg, setPushMsg] = useState<PushMsg | null>(null);
  const [email, setEmail] = useState<EmailDraft | null>(null);

  // Live values for the async processing steps and event handlers.
  const busy = useRef({ processing: false, ran: false });
  const alive = useRef(true);
  const timers = useRef<{ toast?: number; bg?: number }>({});
  useEffect(() => {
    alive.current = true;
    const t = timers.current;
    return () => {
      alive.current = false;
      clearTimeout(t.toast);
      clearTimeout(t.bg);
    };
  }, []);

  const logLine = useCallback(
    (text: string, tone?: LogLine["tone"]) =>
      setLog((l) => [...l, { time: now(), text, tone }]),
    [],
  );
  const showToast = useCallback((content: ReactNode, ms = 6000) => {
    clearTimeout(timers.current.toast);
    setToast({ content, id: Date.now() });
    timers.current.toast = window.setTimeout(() => setToast(null), ms);
  }, []);
  const hideToast = useCallback(() => {
    clearTimeout(timers.current.toast);
    setToast(null);
  }, []);
  const showBg = (text: string, pct: number, done = false) => {
    clearTimeout(timers.current.bg);
    setBg({ text, pct, done });
  };

  const loadProject = (P: BoqProject) => {
    const S = initialState(P);
    setProject(P);
    setState(S);
    setSel(null);
    setHighlight(noHighlight);
    setShowAll(false);
    setInputsSheet(P.sheets[0]?.id ?? null);
    setLocSheet(P.sheets[0]?.id ?? null);
    setInputsRev((n) => n + 1);
    setSpecCat("all");
    setSpecFocus(null);
    return S;
  };
  const addAudit = (text: string) =>
    setAudit((a) => [`${now()} · ${text}`, ...a]);

  /** Lights drawing regions; the first one's sheet opens on Drawing location. */
  function highlightEls(els: string[], conflict = false) {
    const lit = els.filter((k) => project.elements[k]);
    setHighlight({ els: lit, conflict });
    setShowAll(false);
    if (lit.length) setLocSheet(project.elements[lit[0]].sheet || "S1");
  }

  /** Opens a schedule line in Item detail and lights it on the drawing. */
  function selectItem(id: string, S: BoqState = state) {
    const it = project.items.find((i) => i.id === id);
    if (!it) return;
    setSel(id);
    highlightEls(it.els, statusOf(project, S, it) === "conflict");
  }

  /** A drawing region was clicked: open its first schedule line. */
  function elementClick(k: string) {
    const its = project.items.filter((i) => i.els.includes(k));
    highlightEls([k]);
    if (its.length) {
      toTab.current("schedule");
      selectItem(its[0].id);
      setSearch("");
    }
  }

  /** Applies a change; with flash, quantities that moved are flashed. */
  function update(next: BoqState, withFlash = false) {
    if (withFlash) {
      const was = Object.fromEntries(
        project.items.map((i) => [i.id, qtyOf(state, i).q]),
      );
      setFlash(
        project.items
          .filter((i) => qtyOf(next, i).q !== was[i.id])
          .map((i) => i.id),
      );
    }
    setState(next);
    const it = sel && project.items.find((i) => i.id === sel);
    if (it) highlightEls(it.els, statusOf(project, next, it) === "conflict");
  }

  function setInput(k: string, v: number) {
    addAudit(`input ${k}: ${state.inputs[k]} → ${v}`);
    update({ ...state, inputs: { ...state.inputs, [k]: v } }, true);
  }

  /** Item detail: Approve. */
  function approve(id: string) {
    const it = project.items.find((i) => i.id === id)!;
    const st = statusOf(project, state, it);
    if (st === "conflict")
      addAudit(`${id} approved while its conflict was still open`);
    addAudit(`${id} approved (was ${st})`);
    update({
      ...state,
      review: {
        ...state.review,
        [id]: { ...state.review[id], status: "approved" },
      },
    });
  }

  /** Item detail: Override qty → Apply. */
  function overrideQty(id: string, v: number) {
    const it = project.items.find((i) => i.id === id)!;
    addAudit(`${id} qty ${qtyOf(state, it).q} → ${v} (override, approved)`);
    update({
      ...state,
      review: {
        ...state.review,
        [id]: { ...state.review[id], override: v, status: "approved" },
      },
    });
  }

  /** Item detail: Clear. */
  function clearReview(id: string) {
    const review = { ...state.review };
    delete review[id];
    addAudit(`${id} review cleared`);
    update({ ...state, review });
  }

  function setRate(id: string, v: number | null) {
    setState((s) => {
      const rates = { ...s.rates };
      if (v == null) delete rates[id];
      else rates[id] = v;
      return { ...s, rates };
    });
  }

  function setOhp(v: number | null) {
    addAudit(`OHP ${state.ohp}% → ${v}%`);
    setState((s) => ({ ...s, ohp: v }));
  }

  /** A spec clause link: open it on the Spec clauses tab. */
  function showSpec(id: string) {
    setSpecCat("all");
    setSpecFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }));
    toTab.current("spec");
  }

  /** Review queue: open a bill item on the Schedule tab. */
  function openItem(id: string) {
    toTab.current("schedule");
    selectItem(id);
  }

  /** Review queue: Confirm decision on an issue. */
  function applyDecision(k: string, optKey: string) {
    setPushMsg(null);
    const o = project.issueDetail[k]?.opts.find((x) => x.k === optKey);
    if (!o) return;
    const at = now(),
      title = project.issues[k].title;
    if (o.query) {
      addAudit(`${k} ${title}: query raised`);
      update({
        ...state,
        issueState: {
          ...state.issueState,
          [k]: { query: true, at, label: o.lbl },
        },
      });
      return;
    }
    const inputs = { ...state.inputs },
      descOverrides = { ...state.descOverrides },
      excl = [...state.excl];
    const undo: NonNullable<IssueDecision["undo"]> = {
      inputs: {},
      desc: {},
      excl: [],
    };
    for (const [ik, v] of Object.entries(o.inputs ?? {})) {
      undo.inputs[ik] = inputs[ik];
      inputs[ik] = typeof v === "string" ? evalExpr(v, inputs) : Number(v);
    }
    for (const [id, d] of Object.entries(o.desc ?? {})) {
      undo.desc[id] = descOverrides[id];
      descOverrides[id] = d;
    }
    for (const id of o.excl ?? [])
      if (!excl.includes(id)) {
        excl.push(id);
        undo.excl.push(id);
      }
    addAudit(`${k} ${title}: ${o.lbl}`);
    update(
      {
        ...state,
        inputs,
        descOverrides,
        excl,
        issueState: {
          ...state.issueState,
          [k]: { resolved: true, label: "Decision: " + o.lbl, at, undo },
        },
      },
      true,
    );
    setInputsRev((n) => n + 1);
  }

  /** Review queue: Undo a decision, restoring what it changed. */
  function undoDecision(k: string) {
    setPushMsg(null);
    const S = state.issueState[k];
    const issueState = { ...state.issueState };
    delete issueState[k];
    if (!S?.undo) {
      update({ ...state, issueState });
      return;
    }
    const inputs = { ...state.inputs, ...S.undo.inputs },
      descOverrides = { ...state.descOverrides };
    for (const [id, d] of Object.entries(S.undo.desc)) {
      if (d == null) delete descOverrides[id];
      else descOverrides[id] = d;
    }
    const excl = state.excl.filter((id) => !S.undo!.excl.includes(id));
    addAudit(`${k} decision undone`);
    update({ ...state, inputs, descOverrides, excl, issueState }, true);
    setInputsRev((n) => n + 1);
  }

  /** Review queue: Push approved items to pricing (simulated). */
  function pushToPricing() {
    const confK = Object.keys(project.issues).filter(
      (k) =>
        project.issues[k].sev === "conflict" && issueOpen(project, state, k),
    );
    if (confK.length) {
      setPushMsg({
        ok: false,
        text: `Blocked by ${confK.length} open conflict(s): ${confK.map((k) => project.issues[k].title).join("; ")}`,
      });
      return;
    }
    const st = (i: (typeof project.items)[number]) =>
      statusOf(project, state, i);
    const ok = project.items.filter((i) =>
      ["auto", "approved"].includes(st(i)),
    ).length;
    const held = project.items.filter((i) =>
      ["needs_review", "provisional"].includes(st(i)),
    ).length;
    setPushMsg({
      ok: true,
      text: `✓ ${ok} items sent to pricing engine (simulated). ${held} held for review.`,
    });
    addAudit(`pushed ${ok} items to pricing`);
  }

  function restoreInputs() {
    update({ ...state, inputs: defaultInputs(project) });
    addAudit("inputs restored to drawing values");
    setInputsRev((n) => n + 1);
  }

  /** Runs the example job from its saved reading results. */
  async function processExample() {
    busy.current.processing = true;
    setProcessing(true);
    const P = EXAMPLE_PROJECT;
    const S = loadProject(P);
    const setKnown = (text: string, tone: Tone) =>
      setDocs((list) =>
        list.map((d) => (d.known ? { ...d, status: { text, tone } } : d)),
      );
    const steps: [string, [string, LogLine["tone"]?][]][] = [
      [
        "Reading documents",
        [
          [
            "Built-in example: extraction results were prepared in advance for this job",
          ],
          [
            "Sheet register: 1077811 · Sheet 1 · EXISTING & PROPOSED LAYOUT · 1:30 · 08/06/26 · rev –",
          ],
        ],
      ],
      [
        "Reading drawing",
        [
          ["Scale 1:30 verified on dim '2040' (295 px @110 dpi)"],
          [
            "Notes: 10 project spec items (D-01…D-10); concrete floor; ceiling 2215",
          ],
          ["Legend shows boxing hatches but none found on plans", "w"],
          [`Elements extracted: ${Object.keys(P.elements).length}`],
        ],
      ],
      ["Reading specification", [[`Clauses: ${P.spec.length}`]]],
      [
        "Matching spec to drawing",
        [
          ["Conflict: shower model (drawing vs spec)", "e"],
          ["Conflict: extractor model (drawing vs spec)", "e"],
        ],
      ],
      [
        "Measuring quantities",
        [
          [`Items generated: ${P.items.length}`],
          ...P.checks(S.inputs)
            .filter((c) => c.sev !== "ok")
            .map((c): [string, LogLine["tone"]] => [`Check: ${c.msg}`, "e"]),
        ],
      ],
      [
        "Scoring and review queue",
        [[`Queries drafted: ${Object.keys(P.issues).length}`]],
      ],
    ];
    for (let i = 0; i < steps.length; i++) {
      const [name, lines] = steps[i];
      showBg(
        `${name}… (${i + 1}/${steps.length})`,
        Math.round((i / steps.length) * 100),
      );
      setKnown(`${name}…`, "muted");
      for (const [text, tone] of lines) {
        logLine(text, tone);
        await sleep(200);
        if (!alive.current) return;
      }
      await sleep(250);
      if (!alive.current) return;
    }
    finishProcessing(P, S);
  }

  function finishProcessing(P: BoqProject, S: BoqState) {
    busy.current = { processing: false, ran: true };
    setRan(true);
    setProcessing(false);
    const m = P.meta;
    setProjSub(
      [m.address, m.project, m.drawing, m.specification]
        .filter(Boolean)
        .join(" · "),
    );
    setDocs((list) =>
      list.map((d) =>
        d.role !== "ignore" && d.readable
          ? { ...d, status: { text: "✓ Processed", tone: "ok" } }
          : d,
      ),
    );
    setTests(runSelfTests(P, S, view));
    const c = (s: Status) =>
      P.items.filter((i) => statusOf(P, S, i) === s).length;
    const live = liveItems(P, S).length;
    const nConf = Object.keys(P.issues).filter(
      (k) => P.issues[k].sev === "conflict" && issueOpen(P, S, k),
    ).length;
    const confTxt = `${nConf} conflict${nConf === 1 ? "" : "s"} (${c("conflict")} items)`;
    const nSec = new Set(P.items.map((i) => i.s)).size;
    showBg(`Schedule ready · ${live} items · ${nConf} conflicts`, 100, true);
    logLine(
      `Done. ${live} items: auto ${c("auto")}, review ${c("needs_review")}, provisional ${c("provisional")}, conflict ${c("conflict")}`,
      "g",
    );
    setReady(
      <>
        {live} items measured across {nSec} NRM2 work sections and{" "}
        {P.trades.length} trades. <b>{confTxt}</b> to resolve and{" "}
        {c("needs_review") + c("provisional")} items need review before pricing.
        {P.example
          ? ""
          : " Quantities come from the inputs on the Inputs tab – check any marked “assumed”."}
      </>,
    );
    showToast(
      <>
        <b>Schedule of works ready</b>
        <br />
        {live} items · {confTxt} to resolve
        <br />
        <button
          type="button"
          className="boq-btn small"
          onClick={() => {
            toTab.current("schedule");
            hideToast();
          }}
        >
          Open schedule
        </button>
      </>,
      9000,
    );
    timers.current.bg = window.setTimeout(() => {
      if (!busy.current.processing) setBg(null);
    }, 8000);
  }

  /**
   * Starts processing when it can. Without a reading engine only the example
   * files can be processed, as in the prototype outside Claude.
   */
  function schedule(list: BoqDoc[]) {
    if (busy.current.processing || busy.current.ran) return;
    const kD = list.some((d) => d.role === "drawing" && d.known),
      kS = list.some((d) => d.role === "spec" && d.known);
    if (kD && kS) {
      void processExample();
      return;
    }
    if (list.some((d) => d.readable && !d.known))
      showToast(
        "Processing your own jobs needs the reading engine, which is not available yet. The 9 Tynan Close example works.",
        9000,
      );
  }

  function addFiles(files: File[]) {
    if (busy.current.ran) {
      showToast(
        "A project is already loaded – press Clear project to start a new one.",
      );
      return;
    }
    const next = [...docs];
    for (const f of files) {
      const d = classify(f);
      if (next.some((x) => x.name === d.name && x.size === d.size)) continue;
      next.push({
        ...d,
        status: d.readable
          ? { text: "Ready", tone: "" }
          : {
              text: "Not readable here – export DWG/DXF/IFC to PDF",
              tone: "warn",
            },
      });
      logLine(`Received ${d.name} (${fmtSize(d.size)})`);
    }
    setDocs(next);
    schedule(next);
  }

  function setRole(index: number, role: DocRole) {
    const next = docs.map((d, i) => (i === index ? { ...d, role } : d));
    setDocs(next);
    schedule(next);
  }

  function loadExample() {
    if (busy.current.processing || busy.current.ran) return;
    setDocs(
      EXAMPLE_DOCS.map((d) => ({ ...d, status: { text: "Queued", tone: "" } })),
    );
    void processExample();
  }

  function processDocs() {
    if (busy.current.processing || busy.current.ran) return;
    schedule(docs);
  }

  function clear() {
    if (busy.current.processing) return;
    busy.current = { processing: false, ran: false };
    clearTimeout(timers.current.bg);
    setDocs([]);
    setRan(false);
    loadProject(EXAMPLE_PROJECT);
    setProjSub(noProjectText);
    setReady(null);
    setBg(null);
    setLog([]);
    setAudit([]);
    setPushMsg(null);
    setEmail(null);
  }

  const hasDrawing = docs.some((d) => d.role === "drawing" && d.readable);

  return {
    project,
    state,
    setState,
    view,
    setView,
    tests,
    rerunTests: () => setTests(runSelfTests(project, state, view)),
    docs,
    log,
    bg,
    toast,
    hideToast,
    processing,
    ran,
    projSub,
    ready,
    canProcess: !processing && !ran && hasDrawing,
    addFiles,
    setRole,
    loadExample,
    processDocs,
    clear,
    audit,
    highlight,
    highlightEls,
    showAll,
    setShowAll,
    elementClick,
    sel,
    setSel,
    inputsRev,
    locSheet,
    setLocSheet,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    flash,
    setFlash,
    specFocus,
    clearSpecFocus: useCallback(() => setSpecFocus(null), []),
    specCat,
    setSpecCat,
    selectItem,
    approve,
    overrideQty,
    clearReview,
    setRate,
    setOhp,
    showSpec,
    openItem,
    applyDecision,
    undoDecision,
    pushToPricing,
    pushMsg,
    email,
    setEmail,
    addAudit,
    showToast,
    inputsSheet,
    setInputsSheet,
    inputsZoom,
    setInputsZoom,
    setInput,
    restoreInputs,
  };
}

export type BoqSession = ReturnType<typeof useBoqSession>;
