import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Download,
  FileText,
  FolderClosed,
  Loader2,
  PanelLeft,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  fetchTakeoffDrawing,
  fetchTakeoffDrawingTree,
  takeoffTreeErrorMessage,
  type DrawingNode,
} from "@/services/takeoffService";
import { saveWork, type Trace, type Work } from "./work";
import { TakeoffCanvas } from "./takeoff/TakeoffCanvas";
import { TakeoffToolbar, type TakeoffTool } from "./takeoff/TakeoffToolbar";
import { MatchOverlay } from "./takeoff/MatchOverlay";
import {
  useAutoCount,
  type AnalyzeKind,
  type Confirm,
  type Notify,
} from "./takeoff/useAutoCount";
import {
  DetectionOptions,
  BusyOverlay,
  ConfirmDialog,
  PANEL_META,
  SearchTextOptions,
  StatRow,
  ToolPanel,
  type PanelMode,
} from "./takeoff/TakeoffPanel";
import { restoredKind, type CommittedRoi } from "./takeoff/qtoStorage";
import { useDoorFinder } from "./takeoff/useDoorFinder";
import { useWallFinder } from "./takeoff/useWallFinder";
import { WallOverlay } from "./takeoff/WallOverlay";
import { useRoomFinder } from "./takeoff/useRoomFinder";
import { RoomOverlay } from "./takeoff/RoomOverlay";
import { useFloorArea } from "./takeoff/useFloorArea";
import { useFacade } from "./takeoff/useFacade";
import { FacadeOverlay } from "./takeoff/FacadeOverlay";
import { FloorOverlay } from "./takeoff/FloorOverlay";
import "./takeoff.css";

type Props = {
  children: React.ReactNode;
  onBack: () => void;
  id: string;
  projectName: string;
  work: Work;
  onExport: () => void;
};
type PdfPhase = "idle" | "loading" | "ready" | "error";
type Prompt = Parameters<Confirm>[0] & { resolve: (ok: boolean) => void };
const isNavigation = (t: TakeoffTool) => t === "pointer" || t === "hand";
const narrow = () => window.innerWidth < 780;
const filename = (path: string) => path.split(/[\\/]/).pop() || path;

// The open drawing lives in the URL (?path=pdfs/…) so a refresh reopens it,
// like the live app.
function pathFromUrl() {
  return new URLSearchParams(window.location.search).get("path")?.trim() || "";
}
function writePathToUrl(path: string) {
  const url = new URL(window.location.href);
  if (path) url.searchParams.set("path", path);
  else url.searchParams.delete("path");
  window.history.replaceState(
    window.history.state,
    "",
    url.pathname + url.search + url.hash,
  );
}
function drawingFiles(nodes: DrawingNode[]): DrawingNode[] {
  return nodes.flatMap((n) =>
    n.kind === "file" ? [n] : drawingFiles(n.children),
  );
}
/** Folders and files whose name contains the search, with their parents. */
function filterTree(nodes: DrawingNode[], query: string): DrawingNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  return nodes.flatMap((n) => {
    if (n.kind === "file") return n.label.toLowerCase().includes(q) ? [n] : [];
    if (n.label.toLowerCase().includes(q)) return [n];
    const children = filterTree(n.children, q);
    return children.length ? [{ ...n, children }] : [];
  });
}

export function QuantityTakeoffWorkspace({
  id,
  projectName,
  work,
  onExport,
  onBack,
  children,
}: Props) {
  const [tree, setTree] = useState<DrawingNode[]>([]),
    [loading, setLoading] = useState(true),
    [treeError, setTreeError] = useState("");
  const [selected, choose] = useState(pathFromUrl);
  const [pdf, setPdf] = useState<File>(),
    [pdfPhase, setPdfPhase] = useState<PdfPhase>("idle");
  const [message, tell] = useState(""),
    [query, search] = useState("");
  // The live app starts on Select and keeps the tool when another drawing opens.
  const [tool, setTool] = useState<TakeoffTool>("pointer");
  // Which tool's options the right panel shows, and which analysis ran last.
  const [lastTool, setLastToolState] = useState<PanelMode>("autoCount");
  const lastToolRef = useRef(lastTool);
  const [lastKind, setLastKind] = useState<AnalyzeKind>("autoCount");
  // The result card; hidden after a tool change until the next run.
  const [resultVisible, setResultVisible] = useState(false);
  const [resultStamp, setResultStamp] = useState(0);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
    at: number;
  } | null>(null);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  // The right panel: saved items (Select / Pan) or the tool's options.
  const [saved, setSaved] = useState(false);
  const setLastTool = useCallback((mode: PanelMode) => {
    if (lastToolRef.current === mode) return;
    lastToolRef.current = mode;
    setLastToolState(mode);
    setResultVisible(false);
  }, []);
  const notify = useCallback<Notify>(
    (kind, text) => setNotice({ kind, text, at: Date.now() }),
    [],
  );
  const confirm = useCallback<Confirm>(
    (p) => new Promise((resolve) => setPrompt({ ...p, resolve })),
    [],
  );
  const showResult = useCallback((scroll: boolean) => {
    setResultVisible(true);
    if (scroll) setResultStamp((n) => n + 1);
  }, []);
  // Opening a drawing: the last analysis and its result card come back from
  // this session, like the live app.
  useEffect(() => {
    const kind = selected ? restoredKind(id, selected) : null;
    setLastKind(kind ?? "autoCount");
    setResultVisible(kind != null);
  }, [id, selected]);
  const ac = useAutoCount({
    jobId: id,
    path: selected,
    lastKind,
    setLastKind,
    notify,
    confirm,
    showResult,
  });
  const doors = useDoorFinder({
    jobId: id,
    path: selected,
    confidence: ac.confidence,
    setLastKind,
    notify,
    confirm,
    showResult,
  });
  const walls = useWallFinder({
    jobId: id,
    path: selected,
    confidence: ac.confidence,
    setLastKind,
    notify,
    confirm,
    showResult,
  });
  const rooms = useRoomFinder({
    jobId: id,
    path: selected,
    confidence: ac.confidence,
    setLastKind,
    notify,
    confirm,
    showResult,
  });
  const facade = useFacade({
    jobId: id,
    path: selected,
    confidence: ac.confidence,
    setLastKind,
    notify,
    confirm,
    showResult,
  });
  const floor = useFloorArea({
    jobId: id,
    path: selected,
    setLastKind,
    notify,
    showResult,
  });
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);
  // Add Missing Count / Highlight end when another tool's panel takes over.
  const { manualAdd, setManualAdd, setRoi, searchManual, setSearchManual } = ac;
  useEffect(() => {
    if (lastTool !== "autoCount" && manualAdd) {
      setManualAdd(false);
      setRoi(null);
    }
  }, [lastTool, manualAdd, setManualAdd, setRoi]);
  useEffect(() => {
    if (lastTool !== "searchText" && searchManual) setSearchManual(false);
  }, [lastTool, searchManual, setSearchManual]);
  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setTreeError("");
    fetchTakeoffDrawingTree(id, ac.signal)
      .then(setTree)
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setTree([]);
        setTreeError(takeoffTreeErrorMessage(err));
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [id]);
  useEffect(() => {
    writePathToUrl(selected);
    setPdf(undefined);
    if (!selected) {
      setPdfPhase("idle");
      return;
    }
    const ac = new AbortController();
    setPdfPhase("loading");
    fetchTakeoffDrawing(id, selected, ac.signal)
      .then((blob) => {
        if (ac.signal.aborted) return;
        if (!blob) {
          setPdfPhase("error");
          return;
        }
        setPdf(
          new File([blob], filename(selected), {
            type: blob.type || "application/pdf",
          }),
        );
        setPdfPhase("ready");
      })
      .catch(() => {
        if (!ac.signal.aborted) setPdfPhase("error");
      });
    return () => ac.abort();
  }, [id, selected]);
  const files = useMemo(() => drawingFiles(tree), [tree]);
  const file = pdfPhase === "ready" ? pdf : undefined;
  const [sidebar, setSidebar] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const busy =
    ac.loading ||
    ac.searching ||
    doors.loading ||
    walls.loading ||
    rooms.loading ||
    floor.loading ||
    facade.loading;
  const navigation = isNavigation(tool);

  function openPanel(mode?: PanelMode) {
    if (mode) setLastTool(mode);
    setSaved(true);
    setConfirmClear(false);
    if (narrow()) setSidebar(false);
  }
  const closePanel = useCallback(() => {
    setSaved(false);
    setConfirmClear(false);
  }, []);
  // Esc closes the right panel, like the live app.
  useEffect(() => {
    if (!saved || prompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saved, prompt, closePanel]);

  function selectTool(next: TakeoffTool) {
    // Search Text always opens its panel, even when already picked.
    if (next === "textSearch") {
      setTool(next);
      openPanel("searchText");
      return;
    }
    // Picking the active tool again does nothing, like the live app.
    if (next === tool) return;
    setTool(next);
    if (next === "autoCount") setLastTool("autoCount");
    else if (next === "doorFinder") setLastTool("doorFinder");
    else if (next === "wallFinder") setLastTool("wallFinder");
    else if (next === "roomFinder") setLastTool("roomFinder");
    else if (next === "floorArea") setLastTool("floorArea");
    else if (next === "facade") setLastTool("facade");
  }
  /** A box drawn on the drawing goes to the tool that drew it and opens its panel. */
  const setDoorRoi = doors.setRoi;
  const setWallRoi = walls.setRoi;
  const setRoomRoi = rooms.setRoi;
  const setFacadeRoi = facade.setRoi;
  const onRoi = useCallback(
    (roi: CommittedRoi) => {
      if (tool === "doorFinder") {
        setDoorRoi(roi);
        setLastTool("doorFinder");
      } else if (tool === "wallFinder") {
        setWallRoi(roi);
        setLastTool("wallFinder");
      } else if (tool === "facade") {
        setFacadeRoi(roi);
        setLastTool("facade");
      } else if (tool === "roomFinder") {
        setRoomRoi(roi);
        setLastTool("roomFinder");
      } else {
        // A box in Search Text's "Add Missing Highlight" ends that mode.
        const mode =
          lastToolRef.current === "searchText" ? "searchText" : "autoCount";
        if (mode === "searchText") setSearchManual(false);
        setRoi(roi);
        setLastTool(mode);
      }
      setSaved(true);
      setConfirmClear(false);
      if (narrow()) setSidebar(false);
    },
    [
      tool,
      setRoi,
      setDoorRoi,
      setWallRoi,
      setRoomRoi,
      setFacadeRoi,
      setLastTool,
      setSearchManual,
    ],
  );
  /** Floor Area: a click on a page sets the seed and opens its panel. */
  const setFloorSeed = floor.setSeed;
  const onPoint = useCallback(
    (pageNumber: number, point: { x: number; y: number }) => {
      setFloorSeed({ pageNumber, ...point });
      setLastTool("floorArea");
      setSaved(true);
      setConfirmClear(false);
      if (narrow()) setSidebar(false);
    },
    [setFloorSeed, setLastTool],
  );
  function clearAnalysis() {
    ac.clear();
    doors.clear();
    walls.clear();
    rooms.clear();
    floor.clear();
    facade.clear();
    lastToolRef.current = "autoCount";
    setLastToolState("autoCount");
    setResultVisible(false);
    closePanel();
  }
  function toggleManualAdd() {
    if (ac.toggleManualAdd() && !ac.manualAdd) setLastTool("autoCount");
  }
  function toggleSearchManual() {
    if (ac.toggleSearchManual() && !ac.searchManual) setLastTool("searchText");
  }
  // The × answers in the Select tool and in the tool that made the result.
  const removable = (tool === "pointer" || tool === "autoCount") && !busy;
  const doorRemovable = (tool === "pointer" || tool === "doorFinder") && !busy;
  const { roi, result, remove } = ac;
  const { roi: doorRoi, result: doorResult, remove: removeDoor } = doors;
  const wallRemovable = (tool === "pointer" || tool === "wallFinder") && !busy;
  const { roi: wallRoi, result: wallResult, remove: removeWall } = walls;
  const roomRemovable = (tool === "pointer" || tool === "roomFinder") && !busy;
  const { roi: roomRoi, result: roomResult, remove: removeRoom } = rooms;
  const facadeRemovable = (tool === "pointer" || tool === "facade") && !busy;
  const { roi: facadeRoi, result: facadeResult, remove: removeWindow } = facade;
  const { extractions: floorExtractions, seed: floorSeed } = floor;
  const overlay = useCallback(
    (page: number, k: number) => (
      <>
        <MatchOverlay
          page={page}
          k={k}
          roi={roi}
          result={result}
          removable={removable}
          onRemove={remove}
        />
        <MatchOverlay
          variant="doorFinder"
          page={page}
          k={k}
          roi={doorRoi}
          result={doorResult}
          removable={doorRemovable}
          onRemove={removeDoor}
        />
        <FacadeOverlay
          page={page}
          k={k}
          roi={facadeRoi}
          result={facadeResult}
          removable={facadeRemovable}
          onRemove={removeWindow}
        />
        <WallOverlay
          page={page}
          k={k}
          roi={wallRoi}
          result={wallResult}
          removable={wallRemovable}
          onRemove={removeWall}
        />
        <FloorOverlay
          page={page}
          k={k}
          extractions={floorExtractions}
          seed={floorSeed}
        />
        <RoomOverlay
          page={page}
          k={k}
          roi={roomRoi}
          result={roomResult}
          removable={roomRemovable}
          onRemove={removeRoom}
        />
      </>
    ),
    [
      roi,
      result,
      removable,
      remove,
      doorRoi,
      doorResult,
      doorRemovable,
      removeDoor,
      wallRoi,
      wallResult,
      wallRemovable,
      removeWall,
      roomRoi,
      roomResult,
      roomRemovable,
      removeRoom,
      floorExtractions,
      floorSeed,
      facadeRoi,
      facadeResult,
      facadeRemovable,
      removeWindow,
    ],
  );
  const searchMode = lastTool === "searchText";
  const doorMode = lastTool === "doorFinder";
  const wallMode = lastTool === "wallFinder";
  const roomMode = lastTool === "roomFinder";
  const facadeMode = lastTool === "facade";
  const floorMode = lastTool === "floorArea";
  const boxAndResult = Boolean(ac.roi && ac.result);
  // The panel's main button for each tool: label, when it is off, what it runs
  // (live app labels and rules). A box after a run means "add one".
  const primary = ((): { label: string; off: boolean; run: () => void } => {
    const region = (
      hook: { roi: unknown; result: unknown; analyze: () => Promise<void> },
      add: string,
      find: string,
    ) => ({
      label: hook.roi && hook.result ? add : find,
      off: !hook.roi && !hook.result,
      run: () => void hook.analyze(),
    });
    switch (lastTool) {
      case "doorFinder":
        return region(doors, "Add door", "Find Doors");
      case "facade":
        return region(facade, "Add window", "Analyze Facade");
      case "wallFinder":
        return region(walls, "Add wall", "Find Walls");
      case "roomFinder":
        return region(rooms, "Add room", "Find Rooms");
      case "floorArea":
        return {
          label: "Calculate Area",
          off: !floor.seed,
          run: () => void floor.extract(),
        };
      case "searchText":
        return {
          label: boxAndResult ? "Add highlight" : "Search",
          off: !boxAndResult && !ac.searchTerm.trim(),
          run: () => void ac.analyze("searchText"),
        };
      default:
        return {
          label: boxAndResult && ac.manualAdd ? "Add match" : "Analyze",
          off:
            ac.manualAdd && ac.result
              ? !ac.roi
              : // A search result has no region to detect again with.
                !ac.roi && !(ac.result && lastKind === "autoCount"),
          run: () => void ac.analyze("autoCount"),
        };
    }
  })();
  const primaryDisabled = !id || !selected || busy || primary.off;
  const clearDisabled =
    busy ||
    !(
      ac.roi ||
      ac.result ||
      ac.searchTerm.trim() ||
      doors.roi ||
      doors.result ||
      walls.roi ||
      walls.result ||
      rooms.roi ||
      rooms.result ||
      floor.seed ||
      floor.extractions.length ||
      facade.roi ||
      facade.result
    );
  // The result card shows the count of whichever analysis ran last.
  const resultCount =
    lastKind === "doorFinder"
      ? doors.count
      : lastKind === "autoCount" || lastKind === "searchText"
        ? ac.count
        : null;
  function selectFile(path: string) {
    // Clicking the open drawing again closes it, like the live app.
    choose(path === selected ? "" : path);
    tell("");
    if (window.innerWidth < 780) setSidebar(false);
  }
  function selectItem(trace: Trace) {
    const [path] = JSON.parse(trace.sheet) as [string, number];
    if (!files.some((f) => f.path === path)) {
      tell("This drawing is unavailable in this project.");
      return;
    }
    choose(path);
    if (window.innerWidth < 780) setSaved(false);
  }
  function deleteTrace(traceId: string) {
    try {
      saveWork(id, (w) => ({
        ...w,
        quantities: w.quantities.filter((q) => q.trace?.id !== traceId),
      }));
    } catch {
      tell("Could not remove the measurement.");
    }
  }
  const visible = useMemo(() => filterTree(tree, query), [tree, query]);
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
          onClick={() => (saved ? closePanel() : openPanel())}
        >
          <SlidersHorizontal size={14} />
          {navigation ? (
            <>
              Saved items <b>{work.quantities.length}</b>
            </>
          ) : (
            PANEL_META[lastTool].chip
          )}
        </button>
      </header>
      <div className="to-layout" data-layers={sidebar} data-saved={saved}>
        {saved && (
          // Phones: tapping outside the panel closes it, like the live app.
          <button
            type="button"
            className="to-backdrop"
            aria-label="Close quantity take-off options"
            onClick={closePanel}
          />
        )}
        {saved && !navigation && (
          <ToolPanel
            mode={lastTool}
            onClose={closePanel}
            primaryLabel={primary.label}
            onPrimary={primary.run}
            primaryDisabled={primaryDisabled}
            primaryLoading={busy}
            onClear={clearAnalysis}
            clearDisabled={clearDisabled}
            resultStamp={resultStamp}
            result={
              !resultVisible ? undefined : lastKind === "wallFinder" ? (
                <div className="to-stats">
                  <StatRow
                    label="Total wall length"
                    value={walls.totalLengthText}
                  />
                  <StatRow label="Total walls" value={walls.totalWalls} />
                </div>
              ) : lastKind === "roomFinder" ? (
                <div className="to-stats">
                  <StatRow label="Rooms found" value={rooms.roomsFound} />
                  <StatRow label="Total area" value={rooms.totalAreaText} />
                </div>
              ) : lastKind === "facade" ? (
                <div className="to-stats">
                  <StatRow label="Windows found" value={facade.windowsFound} />
                  <StatRow
                    label="Net window area"
                    value={facade.windowAreaText}
                  />
                </div>
              ) : lastKind === "floorArea" ? (
                <div className="to-stats">
                  <StatRow label="Floor area" value={floor.areaText} />
                </div>
              ) : resultCount != null ? (
                <div className="to-stats">
                  <StatRow label="Count" value={resultCount} />
                </div>
              ) : undefined
            }
          >
            {floorMode ? null : searchMode ? (
              <SearchTextOptions
                searchTerm={ac.searchTerm}
                onSearchTerm={ac.setSearchTerm}
                caseSensitive={ac.caseSensitive}
                onCaseSensitive={ac.setCaseSensitive}
                disabled={ac.searching}
                error={ac.searchError}
              />
            ) : (
              <DetectionOptions
                rotationInvariant={ac.rotationInvariant}
                onRotationInvariant={
                  doorMode || wallMode || roomMode || facadeMode
                    ? undefined
                    : ac.setRotationInvariant
                }
                confidence={ac.confidence}
                onConfidence={ac.setConfidence}
              />
            )}
          </ToolPanel>
        )}
        {saved && navigation && (
          <aside className="to-saved" aria-label="Saved items">
            <header>
              <strong>Saved items</strong>
              <button aria-label="Close saved items" onClick={closePanel}>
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
                  <li key={q.trace?.id ?? i}>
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
                {projectName && (
                  <p className="to-project" title={projectName}>
                    {projectName}
                  </p>
                )}
                <div className="to-panel-title">
                  <h3>Layers</h3>
                </div>
                <div className="to-files">
                  {loading ? (
                    <p className="to-tree-note" role="status">
                      <Loader2 size={18} className="to-spin" />
                      Loading tree…
                    </p>
                  ) : treeError ? (
                    <p className="to-tree-note" role="alert">
                      {treeError}
                    </p>
                  ) : !tree.length ? (
                    <p className="to-tree-note">
                      <span>
                        No <b>drawing → pdfs</b> path for this project.
                      </span>
                    </p>
                  ) : (
                    <>
                      <DrawingTree
                        nodes={visible}
                        selected={selected}
                        choose={selectFile}
                      />
                      {query && !visible.length && (
                        <small>No matching drawings</small>
                      )}
                    </>
                  )}
                </div>
              </aside>
            )}
          </div>
          {file ? (
            <>
              <TakeoffCanvas
                key={selected}
                file={file}
                tool={tool}
                drawRoi={
                  !busy &&
                  (tool === "autoCount" ||
                    tool === "doorFinder" ||
                    tool === "wallFinder" ||
                    tool === "roomFinder" ||
                    tool === "facade" ||
                    (tool === "textSearch" && ac.searchManual))
                }
                onRoi={onRoi}
                overlay={overlay}
                onPoint={tool === "floorArea" && !busy ? onPoint : undefined}
                onLine={
                  tool === "wallFinder" && walls.result
                    ? walls.drawLine
                    : undefined
                }
              />
              <TakeoffToolbar
                tool={tool}
                onTool={selectTool}
                extra={
                  tool === "autoCount" ? (
                    <button
                      type="button"
                      className="to-tool-action"
                      aria-pressed={ac.manualAdd}
                      aria-label={
                        ac.manualAdd
                          ? "Cancel add missing count selection"
                          : "Add missing count manually"
                      }
                      title={
                        ac.manualAdd
                          ? "Cancel and stop drawing a box for a missing count."
                          : "Draw a box around a symbol the detector missed, then use Add match in the panel."
                      }
                      disabled={lastKind !== "autoCount" || !ac.result}
                      onClick={toggleManualAdd}
                    >
                      {ac.manualAdd ? "Cancel" : "Add Missing Count"}
                    </button>
                  ) : tool === "textSearch" ? (
                    <button
                      type="button"
                      className="to-tool-action"
                      aria-pressed={ac.searchManual}
                      aria-label={
                        ac.searchManual
                          ? "Cancel manual highlight selection"
                          : "Add missing highlight manually"
                      }
                      title={
                        ac.searchManual
                          ? "Cancel manual highlight selection."
                          : "Draw a box on the PDF to add a missing text highlight."
                      }
                      disabled={lastKind !== "searchText" || !ac.result}
                      onClick={toggleSearchManual}
                    >
                      {ac.searchManual ? "Cancel" : "Add Missing Highlight"}
                    </button>
                  ) : undefined
                }
              />
            </>
          ) : (
            <div className="to-empty">
              {pdfPhase === "loading" ? (
                <>
                  <Loader2 size={30} className="to-spin" />
                  <strong role="status">Loading drawing…</strong>
                </>
              ) : (
                <>
                  <FileText size={30} />
                  <strong>
                    {pdfPhase === "error"
                      ? "Could not render this PDF"
                      : loading
                        ? "Loading project drawings…"
                        : files.length
                          ? "No drawing open"
                          : "No drawings available"}
                  </strong>
                  {!loading && (
                    <span>
                      {pdfPhase === "error"
                        ? "Please choose another file."
                        : files.length
                          ? "Open Layers and choose a drawing PDF."
                          : treeError
                            ? "The drawing list could not be loaded."
                            : "This project has no drawing PDFs."}
                    </span>
                  )}
                </>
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
      {notice && (
        <p
          key={notice.at}
          className="to-notice"
          data-kind={notice.kind}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}
      {busy && (
        <BusyOverlay text={ac.searching ? "Searching…" : "Analyzing…"} />
      )}
      {prompt && (
        <ConfirmDialog
          title={prompt.title}
          text={prompt.text}
          confirmText={prompt.confirmText}
          onDone={(ok) => {
            prompt.resolve(ok);
            setPrompt(null);
          }}
        />
      )}
    </section>
  );
}

function DrawingTree({
  nodes,
  selected,
  choose,
}: {
  nodes: DrawingNode[];
  selected: string;
  choose: (path: string) => void;
}) {
  return (
    <>
      {nodes.map((node) =>
        node.kind === "folder" ? (
          // Every folder starts open, like the live app's Layers tree.
          <details key={node.id} open>
            <summary title={node.label}>
              <ChevronDown size={11} />
              <FolderClosed size={14} />
              <span>{node.label}</span>
            </summary>
            <div className="to-branch">
              <DrawingTree
                nodes={node.children}
                selected={selected}
                choose={choose}
              />
            </div>
          </details>
        ) : (
          <button
            className="to-file"
            key={node.id}
            title={node.label}
            aria-current={selected === node.path}
            onClick={() => choose(node.path)}
          >
            <i>{/\.pdf$/i.test(node.label) ? "PDF" : "FILE"}</i>
            <span>{node.label}</span>
          </button>
        ),
      )}
    </>
  );
}
