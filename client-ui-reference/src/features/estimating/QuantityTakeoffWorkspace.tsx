import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ChevronDown,
  FolderClosed,
  PanelLeft,
  SlidersHorizontal,
  X,
  Crosshair,
  DoorOpen,
  Download,
  FileText,
  Hand,
  Minus,
  MousePointer2,
  Pentagon,
  Plus,
  Ruler,
  Scan,
  Search,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { aiAvailable, askAI } from "../../shared/ai";
import { addDrawingSource, getSources } from "../../shared/sourceStore";
import { documentPath } from "../../shared/tenderPack";
import { measure, roomOutline, similarSymbols } from "./takeoffGeometry";
import { saveWork, type Point, type Trace, type Work } from "./work";
import { useDrawing } from "./useDrawing";
import { TakeoffChat } from "./TakeoffChat";
import { parseTakeoffRequest, type ChatAction } from "./takeoffCommands";
import "./takeoff.css";

type SheetControls = {
  execute: (action: ChatAction) => string | Promise<string>;
  text: () => Promise<string>;
};
const toolHints: Partial<Record<Mode, string>> = {
  "Room fill":
    "Click inside a closed room and review its outline, then type “save as” and the room name.",
  Area: "Mark the perimeter corners in order, then type “save as” and the item name.",
  Wall: "Mark the ends of the wall and any bends, then type “save as” and the wall name.",
  Doors: "Click each door once, then type “save as Doors”.",
  "Auto count":
    "Mark two opposite corners around one symbol, then type “find similar”. Review the markers before saving.",
  Calibrate:
    "Click both ends of a known dimension, then send its length, for example “5 m”.",
};

const modes = [
  { name: "Select", icon: MousePointer2 },
  { name: "Pan", icon: Hand },
  { name: "Calibrate", icon: Ruler },
  { name: "Area", icon: Pentagon },
  { name: "Room fill", icon: Scan },
  { name: "Wall", icon: Ruler },
  { name: "Doors", icon: DoorOpen },
  { name: "Auto count", icon: Crosshair },
] as const;
type Mode = (typeof modes)[number]["name"];
type Props = {
  children: React.ReactNode;
  onBack: () => void;
  id: string;
  editable: boolean;
  work: Work;
  onExport: () => void;
};
const keyOf = (file: File) =>
  JSON.stringify([documentPath(file), file.size, file.lastModified]);
const filename = (path: string) => path.split(/[\\/]/).pop() || path;
const supported = (file: File) => /\.(?:pdf|png|jpe?g|webp)$/i.test(file.name);
const likelyDrawing = (file: File) =>
  /(?:drawings?|floor.?plans?|elevations?|sections?\s+[a-z]-[a-z]|(?:^|[/\\])(?:GA|A|DR)[_-]?\d)/i.test(
    documentPath(file),
  ) && !/drawing register|drawing list/i.test(file.name);
const sampleKey = "sample-ground-floor";
const squareMetres = "m\u00b2";
export function QuantityTakeoffWorkspace({
  id,
  editable,
  work,
  onExport,
  onBack,
  children,
}: Props) {
  const [files, setFiles] = useState<File[]>([]),
    [selected, choose] = useState(""),
    [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true),
    [message, tell] = useState(""),
    [query, search] = useState(""),
    [all, showAll] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true;
    void getSources(id)
      .then((sources) => {
        if (!active) return;
        const docs = sources.filter(supported).sort(
          (a, b) =>
            Number(likelyDrawing(b)) - Number(likelyDrawing(a)) ||
            documentPath(a).localeCompare(documentPath(b), undefined, {
              numeric: true,
            }),
        );
        setFiles(docs);
        choose(
          docs.length ? keyOf(docs[0]) : id === "sample-0" ? sampleKey : "",
        );
      })
      .catch(() => {
        if (active) tell("Could not read the saved drawings on this device.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);
  const file = files.find((f) => keyOf(f) === selected),
    sample = id === "sample-0" && selected === sampleKey;
  const sheet = JSON.stringify([selected, page]);
  const title = sample
    ? "Northbridge - Ground floor"
    : file
      ? documentPath(file)
      : "";
  const [sidebar, setSidebar] = useState(false);
  const [saved, setSaved] = useState(false);
  const controls = useRef<SheetControls>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [picked, pick] = useState("");
  function selectFile(key: string, n = 1) {
    choose(key);
    setPage(n);
    pick("");
    tell("");
    if (window.innerWidth < 780) setSidebar(false);
  }
  function selectItem(trace: Trace) {
    const [fileKey, n] = JSON.parse(trace.sheet) as [string, number];
    if (fileKey !== sampleKey && !files.some((f) => keyOf(f) === fileKey)) {
      tell("This drawing is unavailable on this device.");
      return;
    }
    choose(fileKey);
    setPage(n);
    pick(trace.id);
    if (window.innerWidth < 780) setSaved(false);
  }
  function deleteTrace(traceId: string) {
    try {
      saveWork(id, (w) => ({
        ...w,
        quantities: w.quantities.filter((q) => q.trace?.id !== traceId),
      }));
      if (picked === traceId) pick("");
    } catch {
      tell("Could not remove the measurement.");
    }
  }
  async function runChat(text: string, previous: string): Promise<string> {
    const current = controls.current;
    let action = parseTakeoffRequest(text);
    if (!action && (await aiAvailable())) {
      const reply = await askAI<ChatAction>(
        "drawing-chat",
        JSON.stringify({
          instruction: text,
          previous,
          drawing: title,
          page,
          text: await current?.text(),
          quantities: work.quantities
            .slice(0, 150)
            .map(({ item, quantity, unit, source }) => ({
              item,
              quantity,
              unit,
              source,
            })),
          drawings: files
            .filter(likelyDrawing)
            .slice(0, 200)
            .map((f) => filename(documentPath(f))),
        }),
      );
      if (current !== controls.current)
        return "The sheet changed. Send the request again for the current sheet.";
      if (
        typeof reply.type === "string" &&
        (reply.argument === undefined || typeof reply.argument === "string")
      )
        action = reply;
    }
    if (!action)
      return "Try “open” with a drawing name, “measure a room”, “count doors”, “show saved quantities” or “export to Excel”.";
    const arg = action.argument?.trim() || "";
    if (action.type === "answer")
      return arg || "What would you like to find on this sheet?";
    if (action.type === "open") {
      const words = arg
        .toLowerCase()
        .split(/[\s_./\\-]+/)
        .filter(Boolean);
      const matches = files.filter(
        (f) =>
          words.length &&
          words.every((w) =>
            filename(documentPath(f)).toLowerCase().includes(w),
          ),
      );
      const exact = files.filter((f) =>
        [documentPath(f), filename(documentPath(f))].some(
          (n) => n.toLowerCase() === arg.toLowerCase(),
        ),
      );
      const candidates = exact.length ? exact : matches;
      if (candidates.length === 1) {
        selectFile(keyOf(candidates[0]));
        return "Opened " + documentPath(candidates[0]) + ".";
      }
      return candidates.length
        ? "Which drawing? Include its revision or number.\n" +
            candidates
              .slice(0, 8)
              .map((f) => documentPath(f))
              .join("\n")
        : "No project drawing matches “" + arg + "”.";
    }
    if (action.type === "export") {
      if (!work.quantities.length)
        return "Save a measurement first. The workbook uses the project's saved quantities.";
      await onExport();
      return (
        "Exported " +
        work.quantities.length +
        " saved items with drawing references to Excel."
      );
    }
    if (action.type === "summary") {
      if (!work.quantities.length)
        return "No measurements saved for this project yet.";
      const totals = new Map<string, number>();
      for (const q of work.quantities)
        totals.set(q.unit, (totals.get(q.unit) || 0) + q.quantity);
      return (
        "Project totals: " +
        [...totals]
          .map(
            ([unit, n]) =>
              n.toLocaleString("en-GB", { maximumFractionDigits: 3 }) +
              " " +
              unit,
          )
          .join(", ") +
        "\n" +
        work.quantities
          .slice(0, 12)
          .map((q) => q.item + " · " + q.quantity + " " + q.unit)
          .join("\n") +
        (work.quantities.length > 12 ? "\nSee all rows in Saved items." : "")
      );
    }
    if (action.type === "current")
      return title ? filename(title) + " · Sheet " + page : "No sheet is open.";
    return current ? current.execute(action) : "Open or add a drawing first.";
  }
  const hasDrawings = files.some(likelyDrawing);
  const visible = files.filter(
    (f) =>
      (all ||
        query ||
        !hasDrawings ||
        likelyDrawing(f) ||
        keyOf(f) === selected) &&
      documentPath(f).toLowerCase().includes(query.toLowerCase()),
  );
  const folders = useMemo(
    () => groupDrawings(visible),
    [files, all, query, selected, hasDrawings],
  );
  return (
    <section className="takeoff" aria-label="Quantity Takeoff">
      <header className="to-head">
        <button
          className="to-back"
          aria-label="Back to estimating"
          onClick={onBack}
        >
          <ArrowLeft size={16} />
        </button>
        <h2 className="sr-only">Quantity Takeoff</h2>
        <label className="to-search">
          <Search size={15} />
          <input
            type="search"
            aria-label="Search drawings"
            placeholder="Search drawings..."
            value={query}
            onChange={(e) => {
              search(e.target.value);
              setSidebar(true);
              if (window.innerWidth < 780) {
                setSaved(false);
              }
            }}
          />
        </label>
        <button
          className="to-saved-trigger"
          aria-expanded={saved}
          onClick={() => {
            setSaved(!saved);
            setConfirmClear(false);
            if (!saved && window.innerWidth < 780) setSidebar(false);
          }}
        >
          <SlidersHorizontal size={14} />
          Saved items <b>{work.quantities.length}</b>
        </button>
      </header>
      <div className="to-layout" data-layers={sidebar} data-saved={saved}>
        <TakeoffChat
          onOpen={() => {
            setSaved(false);
            if (window.innerWidth < 780) setSidebar(false);
          }}
          context={title ? filename(title) + " · Sheet " + page : ""}
          run={runChat}
        />
        {saved && (
          <aside className="to-saved" aria-label="Saved items">
            <header>
              <strong>Saved items</strong>
              <button
                aria-label="Close saved items"
                onClick={() => {
                  setSaved(false);
                  setConfirmClear(false);
                }}
              >
                <X size={14} />
              </button>
            </header>
            <div className="to-drawer-actions">
              <button disabled={!work.quantities.length} onClick={onExport}>
                <Download size={13} /> Excel
              </button>
              <button
                disabled={!work.quantities.length}
                onClick={() => setConfirmClear(true)}
              >
                Clear all
              </button>
            </div>
            {confirmClear && (
              <div className="to-confirm">
                <p>Remove all saved measurements in this project?</p>
                <button
                  onClick={() => {
                    try {
                      saveWork(id, (w) => ({ ...w, quantities: [] }));
                      pick("");
                      setConfirmClear(false);
                    } catch {
                      tell("Could not clear measurements.");
                    }
                  }}
                >
                  Remove all
                </button>
                <button onClick={() => setConfirmClear(false)}>Cancel</button>
              </div>
            )}
            <div className="to-panel-title">
              <h3>Saved items</h3>
              <b>{work.quantities.length}</b>
            </div>
            {work.quantities.length ? (
              <ul>
                {work.quantities.map((q, i) => (
                  <li
                    key={q.trace?.id ?? i}
                    data-picked={!!q.trace && q.trace.id === picked}
                  >
                    <button
                      className="to-entry"
                      disabled={!q.trace}
                      onClick={() => q.trace && selectItem(q.trace)}
                    >
                      <strong>{q.item}</strong>
                      <span>
                        {q.quantity.toLocaleString("en-GB", {
                          maximumFractionDigits: 3,
                        })}{" "}
                        {q.unit}
                      </span>
                      <small title={q.source}>
                        {q.source.split("/").slice(-2).join("/")}
                      </small>
                    </button>
                    {q.trace && (
                      <button
                        aria-label={"Remove " + q.item}
                        onClick={() => deleteTrace(q.trace!.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="to-no-items">No items saved yet.</p>
            )}
            <div className="to-manual">{children}</div>
          </aside>
        )}
        <div className="to-main">
          <div className="to-layers">
            <button
              className="to-layer-title"
              aria-label="Toggle drawings"
              aria-expanded={sidebar}
              title={sidebar ? "Hide drawing list" : "Show drawing list"}
              onClick={() => {
                setSidebar(!sidebar);
                if (!sidebar && window.innerWidth < 780) {
                  setSaved(false);
                }
              }}
            >
              <PanelLeft size={16} />
            </button>
            {sidebar && (
              <aside className="to-side" aria-label="Drawing layers">
                <div className="to-panel-title">
                  <h3>Layers</h3>
                  {editable && (
                    <>
                      <button
                        className="to-add"
                        onClick={() => input.current?.click()}
                      >
                        <Upload size={14} />
                        Add drawing
                      </button>
                      <input
                        ref={input}
                        hidden
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={async (e) => {
                          const f = e.currentTarget.files?.[0];
                          e.currentTarget.value = "";
                          if (!f) return;
                          if (!supported(f)) {
                            tell("Choose a PDF, PNG, JPEG or WebP drawing.");
                            return;
                          }
                          try {
                            const list = await addDrawingSource(id, f);
                            setFiles(list.filter(supported));
                            choose(keyOf(f));
                            setPage(1);
                            search("");
                            tell("");
                          } catch {
                            tell("Could not save the drawing on this device.");
                          }
                        }}
                      />
                    </>
                  )}
                </div>
                <div className="to-files">
                  {id === "sample-0" && !query && (
                    <button
                      className="to-file"
                      aria-current={sample}
                      onClick={() => selectFile(sampleKey)}
                    >
                      <i>PLAN</i>
                      <span>Sample ground floor</span>
                    </button>
                  )}
                  <DrawingTree
                    node={folders}
                    selected={selected}
                    choose={selectFile}
                    expand={!!query}
                  />
                  {query && !visible.length && (
                    <small>No matching drawings</small>
                  )}
                </div>
                {hasDrawings && (
                  <button className="to-filter" onClick={() => showAll(!all)}>
                    {all ? "Show drawing files" : "Show all PDFs and images"}
                  </button>
                )}
              </aside>
            )}
          </div>
          {title ? (
            <DrawingView
              controls={controls}
              key={sheet}
              {...{
                id,
                file,
                sample,
                page,
                sheet,
                title,
                work,
                setPage,
                picked,
                pick,
              }}
            />
          ) : (
            <div className="to-empty">
              <FileText size={30} />
              <strong>
                {loading
                  ? "Loading project drawings…"
                  : "No drawings available"}
              </strong>
              {!loading && (
                <span>
                  {editable
                    ? "Add a PDF or image to begin measuring."
                    : "No drawing files are available on this device."}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      {message && (
        <p className="to-status" role="status">
          {message}
        </p>
      )}
    </section>
  );
}

type DrawingFolder = {
  folders: Map<string, DrawingFolder>;
  files: File[];
  keys: Set<string>;
};
function groupDrawings(files: File[]) {
  const folder = (): DrawingFolder => ({
    folders: new Map(),
    files: [],
    keys: new Set(),
  });
  const root = folder();
  for (const f of files) {
    let current = root;
    for (const name of documentPath(f)
      .split(/[\\/]/)
      .filter(Boolean)
      .slice(0, -1)) {
      if (!current.folders.has(name)) current.folders.set(name, folder());
      current = current.folders.get(name)!;
      current.keys.add(keyOf(f));
    }
    current.files.push(f);
  }
  return root;
}
function DrawingTree({
  node,
  selected,
  choose,
  expand,
  level = 0,
}: {
  node: DrawingFolder;
  selected: string;
  choose: (key: string) => void;
  expand: boolean;
  level?: number;
}) {
  return (
    <>
      {[...node.folders].map(([name, folder]) => (
        <details
          key={name}
          open={expand || folder.keys.has(selected) || level === 0}
        >
          <summary title={name}>
            <ChevronDown size={11} />
            <FolderClosed size={14} />
            <span>{name}</span>
          </summary>
          <div className="to-branch">
            <DrawingTree
              node={folder}
              selected={selected}
              choose={choose}
              expand={expand}
              level={level + 1}
            />
          </div>
        </details>
      ))}
      {node.files.map((f) => (
        <button
          className="to-file"
          key={keyOf(f)}
          title={documentPath(f)}
          aria-current={selected === keyOf(f)}
          onClick={() => choose(keyOf(f))}
        >
          <i>{/\.pdf$/i.test(f.name) ? "PDF" : "IMG"}</i>
          <span>{filename(documentPath(f))}</span>
        </button>
      ))}
    </>
  );
}

function DrawingView({
  controls,
  id,
  file,
  sample,
  page,
  sheet,
  title,
  work,
  setPage,
  picked,
  pick,
}: {
  controls: React.RefObject<SheetControls | null>;
  id: string;
  file?: File;
  sample: boolean;
  page: number;
  sheet: string;
  title: string;
  work: Work;
  setPage: (n: number) => void;
  picked: string;
  pick: (id: string) => void;
}) {
  const { canvas, pageCount, error, sheetText, retry } = useDrawing(
    file,
    page,
    sample,
  );
  const [mode, setMode] = useState<Mode>(picked ? "Select" : "Wall"),
    [points, plot] = useState<Point[]>([]),
    [name, rename] = useState("Wall length"),
    [distance, setDistance] = useState("");
  const [note, tell] = useState(""),
    [zoom, setZoom] = useState(0.75),
    [review, setReview] = useState(false),
    [ai, setAi] = useState(false),
    [busy, setBusy] = useState(false);
  const [box, setBox] = useState<Point[]>([]);
  const [resume, setResume] = useState<{
    mode: Mode;
    points: Point[];
    name: string;
  } | null>(null);
  const view = useRef<HTMLDivElement>(null),
    bitmap = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const request = useRef(0);
  useEffect(() => {
    let live = true;
    void aiAvailable().then((ok) => {
      if (live) setAi(ok);
    });
    return () => {
      live = false;
      request.current++;
    };
  }, []);
  useEffect(() => {
    if (canvas && bitmap.current) bitmap.current.replaceChildren(canvas);
  }, [canvas]);
  const scale = work.scales?.[sheet] || 0,
    ratio = canvas ? canvas.height / canvas.width : 1;
  const rows = work.quantities.filter((q) => q.trace?.sheet === sheet);
  const kind: Trace["kind"] =
    mode === "Area" || mode === "Room fill"
      ? "area"
      : mode === "Wall"
        ? "wall"
        : "count";
  const unit = kind === "area" ? squareMetres : kind === "wall" ? "m" : "nr";
  function reset(next: Mode) {
    request.current++;
    setResume(null);
    setBusy(false);
    setMode(next);
    plot([]);
    setBox([]);
    setReview(false);
    pick("");
    tell("");
    rename(
      next === "Area" || next === "Room fill"
        ? "Floor area"
        : next === "Wall"
          ? "Wall length"
          : "Doors",
    );
  }
  function chooseMode(next: Mode) {
    if (
      next === "Calibrate" &&
      (mode === "Area" || mode === "Room fill" || mode === "Wall")
    ) {
      const pending = { mode, points, name };
      reset(next);
      setResume(pending);
    } else reset(next);
  }
  const hint =
    mode === "Calibrate"
      ? "Pick the ends of a known dimension, then enter its length in metres."
      : mode === "Room fill"
        ? "Click inside a closed room. Check the outline before saving."
        : mode === "Area"
          ? "Click the perimeter corners in order, then save the area."
          : mode === "Wall"
            ? "Click along the wall, then save its length."
            : mode === "Doors"
              ? "Click each door once, then save the count."
              : mode === "Auto count"
                ? review
                  ? "Review the markers. Click a marker to remove it or the sheet to add one."
                  : "Click two opposite corners of a symbol to use as a reference."
                : "";
  function click(e: React.MouseEvent<HTMLDivElement>) {
    if (!canvas || busy || mode === "Select" || mode === "Pan") return;
    const r = e.currentTarget.getBoundingClientRect(),
      p = {
        x: (e.clientX - r.left) / r.width,
        y: ((e.clientY - r.top) / r.height) * ratio,
      };
    tell("");
    if (mode === "Room fill") {
      try {
        plot(roomOutline(canvas, p));
      } catch (err) {
        plot([]);
        tell((err as Error).message);
      }
      return;
    }
    if (mode === "Calibrate") {
      plot(points.length === 2 ? [p] : [...points, p]);
      return;
    }
    if (mode === "Auto count" && !review) {
      setBox(box.length === 2 ? [p] : [...box, p]);
      return;
    }
    plot([...points, p]);
  }
  function calibrate(m = Number(distance)) {
    const length = measure("wall", points, 1);
    if (
      !Number.isFinite(m) ||
      m <= 0 ||
      points.length !== 2 ||
      length < 0.00001
    ) {
      const msg = "Enter a positive length and mark two different points.";
      tell(msg);
      return msg;
    }
    const next = m / length;
    try {
      saveWork(id, (w) => ({
        ...w,
        scales: { ...w.scales, [sheet]: next },
        quantities: w.quantities.map((q) =>
          q.trace?.sheet === sheet && q.trace.kind !== "count"
            ? { ...q, quantity: measured(q.trace.kind, q.trace.points, next) }
            : q,
        ),
      }));
      reset(resume?.mode ?? "Select");
      if (resume) {
        plot(resume.points);
        rename(resume.name);
      }
      tell("Scale saved for this sheet.");
      return "Scale saved for this sheet.";
    } catch {
      tell("Could not save this scale.");
      return "Could not save this scale.";
    }
  }
  function measured(k: Trace["kind"], p: Point[], s: number) {
    return Number(measure(k, p, s).toPrecision(6));
  }
  const value = measured(kind, points, scale);
  function save(itemName = name) {
    if (
      !["Area", "Room fill", "Wall", "Doors", "Auto count"].includes(mode) ||
      (mode === "Auto count" && !review)
    )
      return "Start a measurement and review its points before saving.";
    if (kind !== "count" && !scale)
      return "Calibrate this sheet first using a known length.";
    if (!itemName.trim() || !value || (kind === "area" && points.length < 3))
      return "Mark the measurement on the drawing and give it a name.";
    if (mode === "Area" && crosses(points)) {
      tell(
        "The outline crosses itself. Undo a point and follow the perimeter in order.",
      );
      return "The outline crosses itself. Correct the perimeter before saving.";
    }
    const trace: Trace = { id: crypto.randomUUID(), sheet, kind, points };
    try {
      saveWork(id, (w) => ({
        ...w,
        quantities: [
          ...w.quantities,
          {
            trace,
            item: itemName.trim(),
            quantity: value,
            unit,
            source: title + " / p. " + page,
          },
        ],
      }));
      reset("Select");
      pick(trace.id);
      tell("Measurement saved.");
      return (
        "Saved " +
        itemName.trim() +
        " · " +
        value +
        " " +
        unit +
        " on sheet " +
        page +
        "."
      );
    } catch {
      tell("Could not save this measurement.");
      return "Could not save this measurement.";
    }
  }
  async function findSymbols(useAI: boolean) {
    if (!canvas || box.length !== 2)
      return "Mark two opposite corners of a reference symbol first.";
    const token = ++request.current;
    setBusy(true);
    tell("");
    try {
      let found: Point[];
      if (useAI) {
        const [a, b] = box,
          w = canvas.width,
          crop = document.createElement("canvas");
        crop.width = Math.ceil(Math.abs(a.x - b.x) * w);
        crop.height = Math.ceil(Math.abs(a.y - b.y) * w);
        if (crop.width < 4 || crop.height < 4)
          throw Error("Choose a larger symbol.");
        crop
          .getContext("2d")!
          .drawImage(
            canvas,
            Math.min(a.x, b.x) * w,
            Math.min(a.y, b.y) * w,
            crop.width,
            crop.height,
            0,
            0,
            crop.width,
            crop.height,
          );
        const result = await askAI<{ points: Point[] }>(
          "takeoff",
          "Locate this reference symbol on this sheet.",
          [
            { name: "sheet.jpg", data: canvas.toDataURL("image/jpeg", 0.85) },
            { name: "reference.png", data: crop.toDataURL("image/png") },
          ],
        );
        if (!Array.isArray(result.points))
          throw Error("The AI returned no usable locations.");
        found = result.points
          .filter(
            (p) =>
              p &&
              Number.isFinite(p.x) &&
              Number.isFinite(p.y) &&
              p.x >= 0 &&
              p.x <= 1 &&
              p.y >= 0 &&
              p.y <= 1,
          )
          .slice(0, 1000)
          .map((p) => ({ x: p.x, y: p.y * ratio }));
      } else found = similarSymbols(canvas, box[0], box[1]);
      if (token !== request.current) return "The drawing selection changed.";
      plot(found);
      setReview(true);
      tell(found.length + " candidates. Check the markers before saving.");
      return (
        found.length +
        " candidate symbols. Review the markers, then type “save as” and an item name."
      );
    } catch (err) {
      if (token === request.current) tell((err as Error).message);
      return (err as Error).message;
    } finally {
      if (token === request.current) setBusy(false);
    }
  }
  useImperativeHandle(controls, () => ({
    text: sheetText,
    execute({ type, argument = "" }) {
      if (!canvas)
        return (
          error ||
          "The sheet is still loading. Try again when the drawing appears."
        );
      if (type === "printedAreas" || type === "findText") {
        return sheetText().then((text) => {
          if (!text.trim())
            return "No searchable text is available on this sheet.";
          const lines = text
            .split(/\n/)
            .map((s) => s.trim())
            .filter(Boolean);
          const needle = argument.trim().toLowerCase();
          const matches = lines.filter((line) =>
            type === "printedAreas"
              ? /\d\s*(?:m²|m2\b|sq\.?\s*m\b)/i.test(line)
              : needle && line.toLowerCase().includes(needle),
          );
          return matches.length
            ? filename(title) +
                " · Sheet " +
                page +
                "\n" +
                matches
                  .slice(0, 20)
                  .map((line) => line.slice(0, 420))
                  .join("\n")
            : "No matching labels found on this sheet.";
        });
      }
      if (type === "page") {
        const n =
          argument === "next"
            ? page + 1
            : argument === "previous"
              ? page - 1
              : Number(argument);
        if (!Number.isInteger(n) || n < 1 || n > pageCount)
          return "Choose a sheet between 1 and " + pageCount + ".";
        pick("");
        setPage(n);
        return "Showing sheet " + n + " of " + pageCount + ".";
      }
      if (type === "zoom") {
        const percent = Number(argument);
        if (!Number.isFinite(percent) || percent < 50 || percent > 400)
          return "Choose a zoom between 50% and 400%.";
        setZoom(percent / 100);
        return "Zoom set to " + percent + "%.";
      }
      if (type === "scale")
        return mode === "Calibrate"
          ? calibrate(Number(argument))
          : "Select Calibrate and mark two ends of a known dimension first.";
      if (type === "save") return save(argument || name);
      if (type === "match")
        return mode === "Auto count"
          ? findSymbols(false)
          : "Start Auto count and mark a reference symbol first.";
      const tool = modes.find((m) => m.name === argument)?.name;
      if (type === "tool" && tool && toolHints[tool]) {
        if (mode !== tool) chooseMode(tool);
        return (
          toolHints[tool] +
          (!scale && ["Area", "Room fill", "Wall"].includes(tool)
            ? " Calibrate this sheet before saving a measured value."
            : "")
        );
      }
      return "Choose a drawing, measure a room or wall, count symbols, or export saved items.";
    },
  }));
  function draw(
    k: Trace["kind"],
    ps: Point[],
    key: string,
    draft: boolean,
    active = false,
  ) {
    const color = active
      ? "#d76c20"
      : draft
        ? "#6c44d3"
        : k === "wall"
          ? "#d47722"
          : k === "area"
            ? "#268d79"
            : "#3f65bd";
    const select = (e: React.MouseEvent) => {
      if (!draft && mode === "Select") {
        e.stopPropagation();
        pick(key);
      }
    };
    if (k === "count")
      return ps.map((p, i) => (
        <circle
          key={key + i}
          cx={p.x * 1000}
          cy={p.y * 1000}
          r={6}
          fill={color}
          stroke="white"
          strokeWidth={1.5}
          style={{ pointerEvents: mode === "Select" || draft ? "all" : "none" }}
          onClick={(e) => {
            if (draft) {
              e.stopPropagation();
              plot(ps.filter((_, j) => i !== j));
            } else select(e);
          }}
        />
      ));
    const Shape = k === "area" ? "polygon" : "polyline";
    return (
      <g key={key}>
        <Shape
          points={ps.map((p) => p.x * 1000 + "," + p.y * 1000).join(" ")}
          fill={k === "area" ? color : "none"}
          fillOpacity=".23"
          stroke={color}
          strokeWidth={active ? 4 : 2.5}
          vectorEffect="non-scaling-stroke"
          style={{
            pointerEvents: mode === "Select" ? "visiblePainted" : "none",
          }}
          onClick={select}
        />
        {draft &&
          ps.length < 100 &&
          ps.map((p, i) => (
            <circle
              key={i}
              cx={p.x * 1000}
              cy={p.y * 1000}
              r="3"
              fill={color}
            />
          ))}
      </g>
    );
  }
  return (
    <>
      <div className="to-control">
        <button
          aria-label="Previous sheet"
          disabled={page <= 1}
          onClick={() => {
            pick("");
            setPage(page - 1);
          }}
        >
          ‹
        </button>
        <span>
          Sheet {page} / {pageCount}
        </span>
        <button
          aria-label="Next sheet"
          disabled={page >= pageCount}
          onClick={() => {
            pick("");
            setPage(page + 1);
          }}
        >
          ›
        </button>
        <span className="to-spacer" />
        <button
          aria-label="Zoom out"
          disabled={zoom <= 0.5}
          onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
        >
          <Minus size={14} />
        </button>
        <button aria-label="Fit drawing" onClick={() => setZoom(1)}>
          {Math.round(zoom * 100)}%
        </button>
        <button
          aria-label="Zoom in"
          disabled={zoom >= 4}
          onClick={() => setZoom(Math.min(4, zoom + 0.25))}
        >
          <Plus size={14} />
        </button>
      </div>
      <div
        className={
          "to-viewport mode-" +
          (mode === "Pan" ? "pan" : mode === "Select" ? "select" : "draw")
        }
        ref={view}
        onPointerDown={(e) => {
          if (mode !== "Pan" || !view.current) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: view.current.scrollLeft,
            top: view.current.scrollTop,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current && view.current) {
            view.current.scrollLeft =
              drag.current.left + drag.current.x - e.clientX;
            view.current.scrollTop =
              drag.current.top + drag.current.y - e.clientY;
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {canvas ? (
          <div
            className="to-paper"
            style={{ width: zoom * 100 + "%", aspectRatio: "1 / " + ratio }}
            onClick={click}
          >
            <div className="to-bitmap" ref={bitmap} />
            <svg
              aria-label="Drawing markup"
              viewBox={"0 0 1000 " + 1000 * ratio}
              preserveAspectRatio="none"
            >
              {rows.map((q) =>
                draw(
                  q.trace!.kind,
                  q.trace!.points,
                  q.trace!.id,
                  false,
                  q.trace!.id === picked,
                ),
              )}
              {points.length > 0 &&
                draw(
                  mode === "Calibrate" ? "wall" : kind,
                  points,
                  "draft",
                  true,
                )}
              {mode === "Auto count" &&
                !review &&
                box.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x * 1000}
                    cy={p.y * 1000}
                    r={4}
                    fill="#7545d8"
                  />
                ))}
              {box.length === 2 && !review && (
                <rect
                  x={Math.min(box[0].x, box[1].x) * 1000}
                  y={Math.min(box[0].y, box[1].y) * 1000}
                  width={Math.abs(box[0].x - box[1].x) * 1000}
                  height={Math.abs(box[0].y - box[1].y) * 1000}
                  fill="#7545d8"
                  fillOpacity=".14"
                  stroke="#7545d8"
                />
              )}
            </svg>
          </div>
        ) : (
          <div className="to-empty" role="status">
            {error || "Rendering sheet…"}
            {error && (
              <button className="action-secondary" onClick={retry}>
                Retry drawing
              </button>
            )}
          </div>
        )}
      </div>
      <div className="to-tools" role="toolbar" aria-label="Drawing tools">
        {modes.map(({ name: tool, icon: Icon }) => (
          <button
            key={tool}
            disabled={!canvas}
            aria-pressed={mode === tool}
            onClick={() => chooseMode(tool)}
          >
            <Icon size={16} />
            {tool}
          </button>
        ))}
      </div>
      {(hint || note) && (
        <div className="to-inspector">
          {hint && <p>{hint}</p>}
          {mode === "Calibrate" && (
            <div className="to-form">
              <label>
                Known length (m)
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                />
              </label>
              <button
                disabled={points.length !== 2}
                onClick={() => calibrate()}
              >
                Set scale
              </button>
              {scale > 0 && (
                <small>
                  Updating the scale recalculates this sheet’s saved lengths and
                  areas.
                </small>
              )}
            </div>
          )}
          {mode === "Auto count" && !review && (
            <div className="to-form">
              <button
                disabled={box.length !== 2 || busy}
                onClick={() => void findSymbols(false)}
              >
                Find similar symbols
              </button>
              {ai && (
                <button
                  disabled={box.length !== 2 || busy}
                  onClick={() => void findSymbols(true)}
                >
                  Send sheet to AI for count
                </button>
              )}
            </div>
          )}
          {!["Select", "Pan", "Calibrate"].includes(mode) &&
            (mode !== "Auto count" || review) && (
              <div className="to-form">
                <label>
                  Item
                  <input
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
                {kind !== "count" && !scale ? (
                  <button onClick={() => chooseMode("Calibrate")}>
                    Calibrate sheet first
                  </button>
                ) : (
                  <strong>
                    {value.toLocaleString("en-GB", {
                      maximumFractionDigits: 3,
                    })}{" "}
                    {unit}
                  </strong>
                )}
                <button
                  disabled={
                    !name.trim() ||
                    value <= 0 ||
                    (kind === "area" && points.length < 3)
                  }
                  onClick={() => save()}
                >
                  Save measurement
                </button>
              </div>
            )}
          {points.length > 0 && (
            <button
              className="to-undo"
              onClick={() => plot(points.slice(0, -1))}
            >
              <Undo2 size={13} />
              Undo point
            </button>
          )}
          {note && <p role="status">{note}</p>}
        </div>
      )}
    </>
  );
}
function crosses(points: Point[]) {
  const side = (a: Point, b: Point, c: Point) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < points.length; i++)
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      const a = points[i],
        b = points[(i + 1) % points.length],
        c = points[j],
        d = points[(j + 1) % points.length];
      if (
        side(a, b, c) * side(a, b, d) < 0 &&
        side(c, d, a) * side(c, d, b) < 0
      )
        return true;
    }
  return false;
}
