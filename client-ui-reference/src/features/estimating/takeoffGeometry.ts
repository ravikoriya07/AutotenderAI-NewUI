import type { Point, Trace } from "./work";

export function measure(kind: Trace["kind"], points: Point[], scale: number) {
  if (kind === "count") return points.length;
  if (kind === "wall")
    return (
      points
        .slice(1)
        .reduce(
          (sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y),
          0,
        ) * scale
    );
  const twiceArea = points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + p.x * q.y - q.x * p.y;
  }, 0);
  return (Math.abs(twiceArea) * scale * scale) / 2;
}

// Keep drawing coordinates in sheet-width units, so zoom, orientation and display density do not change a trace.
function raster(sheet: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  const factor = Math.min(1, 1100 / Math.max(sheet.width, sheet.height));
  canvas.width = Math.max(1, Math.round(sheet.width * factor));
  canvas.height = Math.max(1, Math.round(sheet.height * factor));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(sheet, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const ink = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < ink.length; i++)
    ink[i] =
      data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11 < 167
        ? 1
        : 0;
  return { ink, w: canvas.width, h: canvas.height };
}

export function roomOutline(sheet: HTMLCanvasElement, point: Point): Point[] {
  const { ink, w, h } = raster(sheet);
  const start = Math.floor(point.y * w) * w + Math.floor(point.x * w);
  if (ink[start] !== 0)
    throw Error("Click inside the room, clear of lines or text.");
  const queue = new Int32Array(ink.length);
  queue[0] = start;
  ink[start] = 2;
  let end = 1,
    top = start;
  for (let pos = 0; pos < end; pos++) {
    const i = queue[pos],
      x = i % w;
    if (x === 0 || x === w - 1 || i < w || i >= w * (h - 1))
      throw Error("The boundary is open. Trace this room using Area.");
    if (i < top) top = i;
    for (const next of [i - 1, i + 1, i - w, i + w])
      if (ink[next] === 0) {
        ink[next] = 2;
        queue[end++] = next;
      }
  }
  if (end < 12)
    throw Error(
      "This region is too small. Try a point farther inside the room.",
    );
  // Follow the outside edge of the connected region clockwise, keeping its interior on the right.
  const dx = [1, 0, -1, 0],
    dy = [0, 1, 0, -1];
  const startX = top % w,
    startY = Math.floor(top / w);
  let x = startX,
    y = startY,
    dir = 0;
  const points: Point[] = [{ x: x / w, y: y / w }];
  for (let step = 0; step < end * 4 + 4; step++) {
    x += dx[dir];
    y += dy[dir];
    const right = [
      y * w + x,
      y * w + x - 1,
      (y - 1) * w + x - 1,
      (y - 1) * w + x,
    ];
    const left = [right[3], right[0], right[1], right[2]];
    const next = [(dir + 1) % 4, dir, (dir + 3) % 4].find(
      (d) => ink[right[d]] === 2 && ink[left[d]] !== 2,
    );
    if (next === undefined) break;
    if (x === startX && y === startY && next === 0 && points.length >= 3)
      return points;
    if (next !== dir) points.push({ x: x / w, y: y / w });
    dir = next;
  }
  throw Error(
    "Could not trace a closed outline. Use Area to mark the corners.",
  );
}

export function similarSymbols(sheet: HTMLCanvasElement, a: Point, b: Point) {
  const { ink, w, h } = raster(sheet);
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) * w)),
    y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) * w));
  const sw = Math.min(w - x0, Math.ceil(Math.abs(a.x - b.x) * w)),
    sh = Math.min(h - y0, Math.ceil(Math.abs(a.y - b.y) * w));
  if (sw < 4 || sh < 4 || sw * sh > 12000)
    throw Error("Mark two opposite corners tightly around one symbol.");
  const offsets: number[] = [];
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++)
      if (ink[(y0 + y) * w + x0 + x]) offsets.push(y * w + x);
  if (offsets.length < 5 || offsets.length > sw * sh * 0.8)
    throw Error("Select a symbol with visible lines and some space around it.");
  const stride = w + 1,
    integral = new Int32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = 0; x < w; x++) {
      sum += ink[y * w + x];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + sum;
    }
  }
  const n = offsets.length,
    probes = Array.from(
      { length: 12 },
      (_, i) => offsets[Math.floor((i * n) / 12)],
    );
  const hits: { x: number; y: number; score: number }[] = [];
  for (let y = 0; y <= h - sh; y++)
    for (let x = 0; x <= w - sw; x++) {
      const at = y * stride + x,
        pos = y * w + x;
      const count =
        integral[at + sh * stride + sw] -
        integral[at + sh * stride] -
        integral[at + sw] +
        integral[at];
      if (
        count < n * 0.75 ||
        count > n * 1.35 ||
        probes.reduce((v, p) => v + ink[pos + p], 0) < 10
      )
        continue;
      let overlap = 0;
      for (const p of offsets) overlap += ink[pos + p];
      const score = overlap / (count + n - overlap);
      if (score > 0.68) hits.push({ x: x + sw / 2, y: y + sh / 2, score });
      if (hits.length > 15000)
        throw Error(
          "Too many similar marks. Choose a more distinctive symbol.",
        );
    }
  const chosen: Point[] = [];
  for (const hit of hits.sort((u, v) => v.score - u.score)) {
    if (
      chosen.every(
        (p) =>
          Math.abs(p.x - hit.x) > sw * 0.6 || Math.abs(p.y - hit.y) > sh * 0.6,
      )
    )
      chosen.push(hit);
    if (chosen.length > 800)
      throw Error("Too many matches. Select a more distinctive symbol.");
  }
  return chosen.map((p) => ({ x: p.x / w, y: p.y / w }));
}
