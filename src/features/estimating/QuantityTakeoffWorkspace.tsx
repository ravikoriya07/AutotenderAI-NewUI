import { useEffect, useMemo, useState } from "react";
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
  const [saved, setSaved] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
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
              <TakeoffCanvas key={selected} file={file} tool={tool} />
              <TakeoffToolbar tool={tool} onTool={setTool} />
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
