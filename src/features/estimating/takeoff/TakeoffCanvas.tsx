import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Loader2, Maximize, Minus, Plus } from "lucide-react";
import { openDrawingPdf } from "../../../shared/pdfText";
import type { TakeoffTool } from "./TakeoffToolbar";
import type { CommittedRoi } from "./qtoStorage";

type Viewport = { width: number; height: number };
type PdfPage = {
  getViewport(options: { scale: number }): Viewport;
  render(options: {
    canvas: HTMLCanvasElement;
    viewport: Viewport;
    transform?: number[];
  }): {
    promise: Promise<void>;
    cancel(): void;
  };
  cleanup(): void;
};
type PdfDocument = {
  numPages: number;
  getPage(n: number): Promise<PdfPage>;
  destroy(): Promise<void>;
};
type PageSize = { page: PdfPage; width: number; height: number };
/** Where the drawing sits: `scale` is the zoom (1 = page as wide as the canvas). */
type View = { scale: number; x: number; y: number };

// Same limits as the live app's canvas.
const MAX_CANVAS_EDGE = 8192;
const MAX_BASE_FIT = 4;
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 10;
// Gap between pages and around the stack, at zoom 1 (they grow with the zoom).
const PAGE_GAP = 12;
const PAD = 8;
// Room kept free for the zoom bar on top and the toolbar below when fitting.
const FIT_TOP = 56;
const FIT_BOTTOM = 84;
const FIT_SIDE = 20;
// How long the wheel must rest before the drawing is redrawn sharp.
const SETTLE_MS = 140;
// One wheel event zooms at most this much, like the live app's ×1.1 / ×0.9
// per notch; small trackpad steps zoom by less, so they stay smooth.
const WHEEL_STEP_IN = Math.log(1.1);
const WHEEL_STEP_OUT = Math.log(0.9);

// The analysis backend measures pages at pdf.js scale 2 (BACKEND_PDF_VIEWPORT_SCALE).
export const BACKEND_SCALE = 2;
// A box smaller than this (screen px) is a click, not a region (like old).
const MIN_ROI_PX = 4;
// A drag thinner than this and at least this long is a line (Wall Finder).
const LINE_MAX_THICKNESS = 10;
const LINE_MIN_LENGTH = 12;
/** A finger that moves less than this (px) is a tap. */
const TAP_SLOP = 8;

/** Draws a page's analysis layer: SVG in backend units; `k` = screen px per unit. */
export type PageOverlay = (pageNumber: number, k: number) => ReactNode;
type Draft = { page: number; x0: number; y0: number; x1: number; y1: number };

const clampZoom = (s: number) => Math.min(Math.max(s, ZOOM_MIN), ZOOM_MAX);

function loadError(err: unknown) {
  const name = err instanceof Error ? err.name : "";
  return name === "PasswordException"
    ? "This PDF requires a password."
    : "Could not render this PDF. Please choose another file.";
}

/**
 * The drawing canvas, like the live app's: every page of the PDF stacked,
 * mouse wheel zooms at the cursor, the Pan tool drags. Zooming moves the
 * already-drawn pages at once (CSS), then redraws them sharp at the new size
 * when the wheel rests, so it stays smooth on large drawings.
 */
export function TakeoffCanvas({
  file,
  tool,
  drawRoi = false,
  onRoi,
  overlay,
  onLine,
  onPoint,
}: {
  file: File;
  tool: TakeoffTool;
  /** Dragging on a page draws a region box (the AI tools). */
  drawRoi?: boolean;
  onRoi?: (roi: CommittedRoi) => void;
  overlay?: PageOverlay;
  /**
   * When set, a thin drag (under 10px across, at least 12px long) is a line,
   * not a box — Wall Finder's hand-drawn wall, like the live app.
   */
  onLine?: (
    pageNumber: number,
    start: { x: number; y: number },
    end: { x: number; y: number },
  ) => void;
  /**
   * When set, a click on a page gives that point (Floor Area's seed), like the
   * live app: at once with a mouse, on a tap (no drag, no pinch) with a finger.
   */
  onPoint?: (pageNumber: number, point: { x: number; y: number }) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const [pages, setPages] = useState<PageSize[]>([]);
  const [error, setError] = useState("");
  const [width, setWidth] = useState(0);
  // The zoom the pages are laid out and drawn at; the live view may differ
  // while a zoom gesture is running.
  const [drawn, setDrawn] = useState(1);
  // Bumps when the view comes to rest, so very zoomed pages redraw the part on screen.
  const [rest, setRest] = useState(0);
  const view = useRef<View>({ scale: 1, x: 0, y: 0 });
  const drawnRef = useRef(drawn);
  drawnRef.current = drawn;
  const fitted = useRef(false);
  const settle = useRef(0);
  const [dragging, setDragging] = useState(false);
  // The region box being dragged, in backend units of its page.
  const [draft, setDraft] = useState<Draft | null>(null);
  const drawing = useRef<{ id: number; page: HTMLElement } | null>(null);
  const widthRef = useRef(0);

  useEffect(() => {
    let live = true,
      doc: PdfDocument | undefined;
    setPages([]);
    setError("");
    fitted.current = false;
    openDrawingPdf(file)
      .then(async (opened) => {
        doc = opened as unknown as PdfDocument;
        if (!live) return void doc.destroy();
        const list: PageSize[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          const vp = page.getViewport({ scale: 1 });
          list.push({ page, width: vp.width, height: vp.height });
        }
        if (live) setPages(list);
      })
      .catch((err: unknown) => {
        if (live) setError(loadError(err));
      });
    return () => {
      live = false;
      void doc?.destroy();
    };
  }, [file]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const next = Math.max(0, el.clientWidth - 2 * FIT_SIDE);
      const prev = widthRef.current;
      widthRef.current = next;
      // Pages are sized from the canvas width: when a side panel opens or
      // closes, keep the drawing the same size on screen instead of jumping.
      if (prev > 0 && next > 0 && prev !== next) {
        const k = prev / next;
        view.current = { ...view.current, scale: view.current.scale * k };
        setDrawn((d) => d * k);
      }
      setWidth(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** Page size on screen at zoom 1: as wide as the canvas (capped like old). */
  const baseSize = useCallback(
    (p: PageSize) => {
      const fit = Math.min(width / p.width, MAX_BASE_FIT);
      return { w: p.width * fit, h: p.height * fit };
    },
    [width],
  );

  const paint = useCallback(() => {
    const { scale, x, y } = view.current;
    if (content.current)
      content.current.style.transform = `translate(${x}px, ${y}px) scale(${
        scale / drawnRef.current
      })`;
    if (percent.current)
      percent.current.textContent = Math.round(scale * 100) + "%";
  }, []);

  /** Apply a new view now; redraw the pages sharp once zooming rests. */
  const show = useCallback(
    (next: View) => {
      view.current = { ...next, scale: clampZoom(next.scale) };
      paint();
      window.clearTimeout(settle.current);
      settle.current = window.setTimeout(() => {
        if (view.current.scale !== drawnRef.current)
          setDrawn(view.current.scale);
        setRest((n) => n + 1);
      }, SETTLE_MS);
    },
    [paint],
  );
  useEffect(() => () => window.clearTimeout(settle.current), []);
  // Layout changed size with `drawn`: reset the CSS scale in the same frame.
  useLayoutEffect(paint, [drawn, paint]);

  /** Zoom by `factor` keeping the point (px, py) of the canvas still. */
  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      const { scale, x, y } = view.current;
      const next = clampZoom(scale * factor);
      const k = next / scale;
      show({ scale: next, x: px - (px - x) * k, y: py - (py - y) * k });
    },
    [show],
  );

  /** Fit every page of the drawing in view, centred, at most 100% (like old). */
  const fit = useCallback(() => {
    const el = box.current;
    if (!el || !pages.length || width <= 0) return;
    const sizes = pages.map(baseSize);
    const stackW = Math.max(...sizes.map((s) => s.w)) + 2 * PAD;
    const stackH =
      sizes.reduce((n, s) => n + s.h, 0) +
      PAGE_GAP * (sizes.length - 1) +
      2 * PAD;
    const roomW = el.clientWidth - 2 * FIT_SIDE;
    const roomH = el.clientHeight - FIT_TOP - FIT_BOTTOM;
    if (roomW <= 0 || roomH <= 0) return;
    const scale = clampZoom(Math.min(roomW / stackW, roomH / stackH, 1));
    window.clearTimeout(settle.current);
    view.current = {
      scale,
      x: (el.clientWidth - stackW * scale) / 2,
      y: FIT_TOP + Math.max(0, (roomH - stackH * scale) / 2),
    };
    if (scale === drawnRef.current) paint();
    else setDrawn(scale);
    setRest((n) => n + 1);
  }, [pages, width, baseSize, paint]);

  // First time the pages are known, fit the drawing in view (like old).
  useEffect(() => {
    if (fitted.current || !pages.length || width <= 0) return;
    fitted.current = true;
    fit();
  }, [pages, width, fit]);

  // Wheel / trackpad zoom at the cursor (non-passive so the page never scrolls).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      // Pinch on a trackpad arrives as ctrl+wheel with small steps.
      const speed = e.ctrlKey ? 0.01 : 0.0018;
      const step = Math.max(
        WHEEL_STEP_OUT,
        Math.min(WHEEL_STEP_IN, -e.deltaY * unit * speed),
      );
      zoomAt(Math.exp(step), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // Pan tool drags with mouse, pen or one finger; two fingers pinch-zoom and
  // move in any tool; the middle mouse button pans in any tool.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ x: number; y: number; d: number } | null>(null);
  function gestureState() {
    const pts = [...pointers.current.values()];
    if (!pts.length) return null;
    const x = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const y = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const d =
      pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    return { x, y, d };
  }
  function local(e: React.PointerEvent) {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  /** Pointer position on a page, in backend units. */
  function pagePoint(e: { clientX: number; clientY: number }, el: HTMLElement) {
    const r = el.getBoundingClientRect();
    const n = Number(el.dataset.page);
    const p = pages[n - 1];
    const bw = p.width * BACKEND_SCALE,
      bh = p.height * BACKEND_SCALE;
    const x = ((e.clientX - r.left) / r.width) * bw;
    const y = ((e.clientY - r.top) / r.height) * bh;
    return {
      page: n,
      x: Math.min(Math.max(x, 0), bw),
      y: Math.min(Math.max(y, 0), bh),
    };
  }
  function startRoi(e: React.PointerEvent<HTMLDivElement>) {
    const el = (e.target as Element).closest<HTMLElement>(".to-page");
    if (!el || !content.current?.contains(el)) return false;
    const p = pagePoint(e, el);
    drawing.current = { id: e.pointerId, page: el };
    setDraft({ page: p.page, x0: p.x, y0: p.y, x1: p.x, y1: p.y });
    return true;
  }
  function cancelRoi() {
    drawing.current = null;
    setDraft(null);
  }
  function endRoi(e: React.PointerEvent<HTMLDivElement>) {
    const d = drawing.current;
    drawing.current = null;
    setDraft(null);
    if (!d || !draft) return;
    const p = pagePoint(e, d.page);
    const r = d.page.getBoundingClientRect();
    const unit = r.width / (pages[p.page - 1].width * BACKEND_SCALE);
    const w = Math.abs(p.x - draft.x0),
      h = Math.abs(p.y - draft.y0);
    const thin = Math.min(w, h) * unit,
      long = Math.max(w, h) * unit;
    if (onLine && thin < LINE_MAX_THICKNESS && long >= LINE_MIN_LENGTH) {
      onLine(p.page, { x: draft.x0, y: draft.y0 }, { x: p.x, y: p.y });
      return;
    }
    if (w * unit < MIN_ROI_PX || h * unit < MIN_ROI_PX) return;
    onRoi?.({
      pageNumber: p.page,
      roi: {
        x: Math.round(Math.min(p.x, draft.x0)),
        y: Math.round(Math.min(p.y, draft.y0)),
        width: Math.round(w),
        height: Math.round(h),
      },
    });
  }
  // A finger that may become a tap on a page (Floor Area).
  const tap = useRef<{
    id: number;
    x: number;
    y: number;
    page: HTMLElement;
  } | null>(null);
  function pointPage(e: React.PointerEvent<HTMLDivElement>) {
    const el = (e.target as Element).closest<HTMLElement>(".to-page");
    return el && content.current?.contains(el) ? el : null;
  }
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const touch = e.pointerType === "touch";
    if (onPoint) {
      const el = pointPage(e);
      if (el && !touch && e.button === 0) {
        e.preventDefault();
        const p = pagePoint(e, el);
        onPoint(p.page, { x: Math.round(p.x), y: Math.round(p.y) });
        return;
      }
      tap.current =
        el && touch && !pointers.current.size
          ? { id: e.pointerId, x: e.clientX, y: e.clientY, page: el }
          : null;
    }
    // AI tools: drag a box on a page. A second finger cancels it and pinches.
    if (drawRoi && onRoi && !pointers.current.size && !drawing.current) {
      if ((touch || e.button === 0) && startRoi(e)) {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        if (touch) pointers.current.set(e.pointerId, local(e));
        gesture.current = gestureState();
        return;
      }
    } else if (drawing.current && touch) cancelRoi();
    // Fingers are always tracked so a second finger can start a pinch.
    if (!touch && e.button !== 1 && !(e.button === 0 && tool === "hand"))
      return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current = gestureState();
    if (!touch || tool === "hand" || pointers.current.size > 1)
      setDragging(true);
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drawing.current;
    if (d && d.id === e.pointerId) {
      if (e.pointerType === "touch")
        pointers.current.set(e.pointerId, local(e));
      const p = pagePoint(e, d.page);
      setDraft((r) => r && { ...r, x1: p.x, y1: p.y });
      return;
    }
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e));
    const now = gestureState(),
      before = gesture.current;
    if (!now || !before) return;
    const moves =
      e.pointerType !== "touch" || tool === "hand" || pointers.current.size > 1;
    if (!moves) {
      gesture.current = now;
      return;
    }
    const { scale, x, y } = view.current;
    let next: View = {
      scale,
      x: x + now.x - before.x,
      y: y + now.y - before.y,
    };
    if (now.d > 0 && before.d > 0) {
      const target = clampZoom(scale * (now.d / before.d));
      const k = target / scale;
      next = {
        scale: target,
        x: now.x - (now.x - next.x) * k,
        y: now.y - (now.y - next.y) * k,
      };
    }
    gesture.current = now;
    show(next);
  }
  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const t = tap.current;
    if (t?.id === e.pointerId) {
      tap.current = null;
      if (
        onPoint &&
        e.type === "pointerup" &&
        Math.hypot(e.clientX - t.x, e.clientY - t.y) < TAP_SLOP
      ) {
        const p = pagePoint({ clientX: t.x, clientY: t.y }, t.page);
        onPoint(p.page, { x: Math.round(p.x), y: Math.round(p.y) });
      }
    }
    if (drawing.current?.id === e.pointerId) {
      pointers.current.delete(e.pointerId);
      gesture.current = gestureState();
      if (e.type === "pointercancel") cancelRoi();
      else endRoi(e);
      return;
    }
    if (!pointers.current.delete(e.pointerId)) return;
    gesture.current = gestureState();
    if (!pointers.current.size) {
      setDragging(false);
      setRest((n) => n + 1);
    }
  }

  // Switching tools drops a box being dragged.
  useEffect(() => {
    if (!drawRoi) cancelRoi();
  }, [drawRoi]);

  const center = (factor: number) => {
    const el = box.current;
    if (el) zoomAt(factor, el.clientWidth / 2, el.clientHeight / 2);
  };
  // Crosshair where the tool draws; Search Text only while a box can be drawn
  // (Add Missing Highlight), like the live app.
  const analysing =
    tool === "textSearch" ? drawRoi : tool !== "pointer" && tool !== "hand";
  return (
    <>
      <div className="to-control" role="group" aria-label="Zoom">
        <button aria-label="Zoom out" onClick={() => center(1 / 1.25)}>
          <Minus size={14} />
        </button>
        <span className="to-zoom" ref={percent} aria-live="off">
          100%
        </span>
        <button aria-label="Zoom in" onClick={() => center(1.25)}>
          <Plus size={14} />
        </button>
        <span className="to-spacer" />
        <button aria-label="Fit drawing" title="Fit drawing" onClick={fit}>
          <Maximize size={13} />
        </button>
      </div>
      <div
        ref={box}
        className="to-canvas"
        role="region"
        aria-label="Canvas"
        data-tool={tool}
        data-dragging={dragging}
        data-analysing={analysing}
        title="Scroll wheel: zoom in/out. Hand tool: drag to pan."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onAuxClick={(e) => e.button === 1 && e.preventDefault()}
      >
        {error ? (
          <div className="to-empty" role="alert">
            {error}
          </div>
        ) : !pages.length || width <= 0 ? (
          <div className="to-empty" role="status" aria-label="Loading drawing">
            <Loader2 size={30} className="to-spin" />
          </div>
        ) : (
          <div
            ref={content}
            className="to-stack"
            style={{ padding: PAD * drawn, gap: PAGE_GAP * drawn }}
          >
            {pages.map((p, i) => {
              const size = baseSize(p);
              const n = i + 1;
              const bw = p.width * BACKEND_SCALE,
                bh = p.height * BACKEND_SCALE;
              const k = (size.w * drawn) / bw;
              const mine = draft?.page === n ? draft : null;
              return (
                <DrawingPage
                  key={i}
                  number={n}
                  page={p.page}
                  width={size.w * drawn}
                  height={size.h * drawn}
                  root={box}
                  rest={rest}
                >
                  <svg
                    className="to-overlay"
                    viewBox={`0 0 ${bw} ${bh}`}
                    preserveAspectRatio="none"
                    aria-hidden={!overlay}
                  >
                    {overlay?.(n, k)}
                    {mine && (
                      <rect
                        className="to-roi-draft"
                        x={Math.min(mine.x0, mine.x1)}
                        y={Math.min(mine.y0, mine.y1)}
                        width={Math.abs(mine.x1 - mine.x0)}
                        height={Math.abs(mine.y1 - mine.y0)}
                      />
                    )}
                  </svg>
                </DrawingPage>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * One PDF page. Draws into a fresh canvas and swaps it in when ready, so the
 * previous (stretched) picture stays on screen while the sharp one renders.
 * Pages outside the visible area wait until they scroll into view. When the
 * page is too big for one canvas (very high zoom), the part on screen is drawn
 * again at full sharpness on top, each time the view comes to rest.
 */
const DrawingPage = memo(function DrawingPage({
  number,
  page,
  width,
  height,
  root,
  rest,
  children,
}: {
  number: number;
  page: PdfPage;
  width: number;
  height: number;
  root: React.RefObject<HTMLDivElement | null>;
  rest: number;
  /** The analysis layer drawn over the page. */
  children?: ReactNode;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const whole = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { root: root.current, rootMargin: "100%" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [root]);
  useEffect(() => {
    const el = whole.current;
    if (!el || !visible || width <= 0 || height <= 0) return;
    const ratio = window.devicePixelRatio || 1;
    const sharp = Math.min(
      ratio,
      MAX_CANVAS_EDGE / width,
      MAX_CANVAS_EDGE / height,
    );
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (width / base.width) * sharp });
    const w = Math.floor(viewport.width),
      h = Math.floor(viewport.height);
    // Already at the size limit: the same bitmap would come out again.
    const current = el.firstElementChild as HTMLCanvasElement | null;
    if (current && current.width === w && current.height === h) return;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const task = page.render({ canvas, viewport });
    let done = false;
    task.promise
      .then(() => {
        done = true;
        el.replaceChildren(canvas);
      })
      .catch(() => {
        /* cancelled by a newer zoom, or the document closed */
      });
    return () => {
      if (!done) task.cancel();
    };
  }, [page, width, height, visible]);
  useEffect(() => {
    const el = detail.current,
      pageEl = holder.current,
      rootEl = root.current;
    if (!el || !pageEl || !rootEl || !visible || width <= 0) return;
    const ratio = window.devicePixelRatio || 1;
    if (Math.max(width, height) * ratio <= MAX_CANVAS_EDGE) {
      el.replaceChildren();
      return;
    }
    const pr = pageEl.getBoundingClientRect(),
      rr = rootEl.getBoundingClientRect();
    const k = pr.width / width;
    const left = Math.max(pr.left, rr.left),
      top = Math.max(pr.top, rr.top),
      right = Math.min(pr.right, rr.right),
      bottom = Math.min(pr.bottom, rr.bottom);
    if (right <= left || bottom <= top || k <= 0) {
      el.replaceChildren();
      return;
    }
    // The visible part, in page pixels.
    const x = (left - pr.left) / k,
      y = (top - pr.top) / k,
      w = (right - left) / k,
      h = (bottom - top) / k;
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (width / base.width) * ratio });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * ratio);
    canvas.height = Math.ceil(h * ratio);
    Object.assign(canvas.style, {
      left: (x / width) * 100 + "%",
      top: (y / height) * 100 + "%",
      width: (canvas.width / ratio / width) * 100 + "%",
      height: (canvas.height / ratio / height) * 100 + "%",
    });
    const task = page.render({
      canvas,
      viewport,
      transform: [1, 0, 0, 1, -x * ratio, -y * ratio],
    });
    let done = false;
    task.promise
      .then(() => {
        done = true;
        el.replaceChildren(canvas);
      })
      .catch(() => {
        /* superseded by a newer view */
      });
    return () => {
      if (!done) task.cancel();
    };
  }, [page, width, height, visible, rest, root]);
  return (
    <div
      ref={holder}
      className="to-page"
      data-page={number}
      style={{ width, height }}
    >
      <div ref={whole} className="to-page-whole" />
      <div ref={detail} className="to-page-detail" />
      {children}
    </div>
  );
});
