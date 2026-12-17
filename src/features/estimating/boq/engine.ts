// The measurement engine of the Bill of Quantities: quantities are worked out
// here in code from the inputs, never by the reading model. Ported from the
// client's Schedule of Works Module prototype; same rules and thresholds.
import type {
  BoqProject,
  BoqState,
  Inputs,
  Item,
  QtyResult,
  Status,
  View,
} from "./types";

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const r3 = (x: number) => Math.round(x * 1000) / 1000;

/* ---------- expression evaluator ---------- */

const fnNames = ["min", "max", "round", "ceil", "floor", "abs"];

export function tokenize(src: string): string[] {
  const re =
    /\s*(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z_][A-Za-z0-9_]*|<=|>=|==|!=|&&|\|\||[-+*/(),<>!])/y;
  const out: string[] = [];
  const s = String(src).trim();
  let pos = 0;
  while (pos < s.length) {
    re.lastIndex = pos;
    const m = re.exec(s);
    if (!m) throw new Error("Bad character at " + pos + " in '" + s + "'");
    out.push(m[1]);
    pos = re.lastIndex;
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  }
  return out;
}

/** Evaluates an expression over the inputs: + - * / ( ), min/max/round/ceil/floor/abs, comparisons, && || !. */
export function evalExpr(src: string, vars: Record<string, number>): number {
  const tk = tokenize(src);
  let i = 0;
  const peek = () => tk[i];
  const next = () => tk[i++];
  const FN: Record<string, (...a: number[]) => number> = {
    min: Math.min,
    max: Math.max,
    round: (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d,
    ceil: Math.ceil,
    floor: Math.floor,
    abs: Math.abs,
  };
  function prim(): number {
    const t = next();
    if (t === undefined) throw new Error("Unexpected end");
    if (t === "(") {
      const v = or();
      if (next() !== ")") throw new Error("Missing )");
      return v;
    }
    if (t === "-") return -prim();
    if (t === "+") return prim();
    if (t === "!") return prim() ? 0 : 1;
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (Object.hasOwn(FN, t) && peek() === "(") {
      next();
      const a: number[] = [];
      if (peek() !== ")") {
        a.push(or());
        while (peek() === ",") {
          next();
          a.push(or());
        }
      }
      if (next() !== ")") throw new Error("Missing )");
      return FN[t](...a);
    }
    if (Object.hasOwn(vars, t)) {
      const v = Number(vars[t]);
      if (isNaN(v)) throw new Error("Input " + t + " is not a number");
      return v;
    }
    throw new Error("Unknown input '" + t + "'");
  }
  function mul() {
    let v = prim();
    while (peek() === "*" || peek() === "/") {
      const o = next(),
        r = prim();
      v = o === "*" ? v * r : v / r;
    }
    return v;
  }
  function add() {
    let v = mul();
    while (peek() === "+" || peek() === "-") {
      const o = next(),
        r = mul();
      v = o === "+" ? v + r : v - r;
    }
    return v;
  }
  function cmp() {
    let v = add();
    while (["<", "<=", ">", ">=", "==", "!="].includes(peek())) {
      const o = next(),
        r = add();
      const e = 1e-9;
      const b =
        o === "<"
          ? v < r - e
          : o === "<="
            ? v <= r + e
            : o === ">"
              ? v > r + e
              : o === ">="
                ? v >= r - e
                : o === "=="
                  ? Math.abs(v - r) <= e
                  : Math.abs(v - r) > e;
      v = b ? 1 : 0;
    }
    return v;
  }
  function and() {
    let v = cmp();
    while (peek() === "&&") {
      next();
      const r = cmp();
      v = v && r ? 1 : 0;
    }
    return v;
  }
  function or(): number {
    let v = and();
    while (peek() === "||") {
      next();
      const r = and();
      v = v || r ? 1 : 0;
    }
    return v;
  }
  const v = or();
  if (i < tk.length) throw new Error("Unexpected '" + tk[i] + "'");
  if (!isFinite(v)) throw new Error("Result is not finite");
  return v;
}

/** The input keys an expression uses. */
export function exprVars(src: string): string[] {
  try {
    return [
      ...new Set(
        tokenize(src).filter(
          (t) => /^[A-Za-z_]/.test(t) && !fnNames.includes(t),
        ),
      ),
    ];
  } catch {
    return [];
  }
}

/** The expression with input values filled in, for the build-up. */
export function showExpr(src: string, vars: Inputs): string {
  try {
    return tokenize(src)
      .map((t) =>
        Object.hasOwn(vars, t) && /^[A-Za-z_]/.test(t)
          ? String(vars[t])
          : t === "*"
            ? " × "
            : t === "/"
              ? " ÷ "
              : t === "+"
                ? " + "
                : t === "-"
                  ? " − "
                  : t === ","
                    ? ", "
                    : t,
      )
      .join("")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return src;
  }
}

/* ---------- NRM2 work sections ---------- */

export const NRM2_ALL: Record<number, string> = {
  1: "Preliminaries",
  2: "Off-site manufactured materials, components and buildings",
  3: "Demolitions",
  4: "Alterations, repairs and conservation",
  5: "Excavating and filling",
  6: "Ground remediation and soil stabilisation",
  7: "Piling",
  8: "Underpinning",
  9: "Diaphragm walls and embedded retaining walls",
  10: "Crib walls, gabions and reinforced earth",
  11: "In-situ concrete works",
  12: "Precast/composite concrete",
  13: "Precast concrete",
  14: "Masonry",
  15: "Structural metalwork",
  16: "Carpentry",
  17: "Sheet roof coverings",
  18: "Tile and slate roof and wall coverings",
  19: "Waterproofing",
  20: "Proprietary linings and partitions",
  21: "Cladding and covering",
  22: "General joinery",
  23: "Windows, screens and lights",
  24: "Doors, shutters and hatches",
  25: "Stairs, walkways and balustrades",
  26: "Metalwork",
  27: "Glazing",
  28: "Floor, wall, ceiling and roof finishings",
  29: "Decoration",
  30: "Suspended ceilings",
  31: "Insulation, fire stopping and fire protection",
  32: "Furniture, fittings and equipment",
  33: "Drainage above ground",
  34: "Drainage below ground",
  35: "Site works",
  36: "Fencing",
  37: "Soft landscaping",
  38: "Mechanical services",
  39: "Electrical services",
  40: "Transportation",
  41: "Builder's work in connection with mechanical, electrical and transportation installations",
};

export const units = ["m", "m2", "m3", "nr", "item", "t"] as const;

/* ---------- state ---------- */

export const defaultInputs = (project: BoqProject): Inputs =>
  Object.fromEntries(project.inputDefs.map((d) => [d.k, d.v]));

/** The state right after a project is loaded. */
export function initialState(project: BoqProject): BoqState {
  return {
    inputs: defaultInputs(project),
    review: {},
    excl: [],
    descOverrides: {},
    issueState: {},
    rates: {},
    ohp: 10,
  };
}

type StatusItem = Pick<Item, "c"> &
  Partial<Pick<Item, "id" | "iss" | "excluded">>;

export const isEx = (state: BoqState, it: StatusItem) =>
  !!it.excluded || (it.id !== undefined && state.excl.includes(it.id));

export const descOf = (state: BoqState, it: Item) =>
  state.descOverrides[it.id] || it.d;

/** True while an issue still needs a decision. */
export function issueOpen(
  project: BoqProject,
  state: BoqState,
  k: string | null | undefined,
): boolean {
  if (!k || !project.issues[k]) return false;
  const D = project.issueDetail[k];
  if (D && D.clears && D.clears(state.inputs)) return false;
  return !state.issueState[k]?.resolved;
}

/** Status from confidence and issues, before any review. */
export function baseStatus(
  project: BoqProject,
  state: BoqState,
  it: StatusItem,
): Status {
  if (isEx(state, it)) return "excluded";
  if (it.iss && project.issues[it.iss]?.sev === "conflict") return "conflict";
  if (it.c >= 0.85) return "auto";
  if (it.c >= 0.6) return "needs_review";
  return "provisional";
}

export function statusOf(
  project: BoqProject,
  state: BoqState,
  it: Item,
): Status {
  const st = state.review[it.id];
  if (st?.status) return st.status;
  if (isEx(state, it)) return "excluded";
  if (it.iss && state.issueState[it.iss]?.resolved) return "approved";
  let b = baseStatus(project, state, it);
  if (b === "conflict" && !issueOpen(project, state, it.iss))
    b = it.c >= 0.85 ? "auto" : "needs_review";
  return b;
}

/** The item's quantity, with a reviewer's override applied. */
export function qtyOf(state: BoqState, it: Item): QtyResult {
  const res = it.f(state.inputs);
  const st = state.review[it.id];
  if (st?.override != null)
    return {
      q: st.override,
      calc: res.calc + `\nOverridden by reviewer → ${st.override}`,
      orig: res.q,
    };
  return res;
}

/* ---------- bills ---------- */

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export type Bill = {
  no: number;
  key: number | string;
  title: string;
  subtitle: string;
  subs: { sub: string; items: Item[] }[];
  /** Item letter within the bill; excluded items have none. */
  refs: Record<string, string>;
};

/** The items grouped into bills: by NRM2 work section or by trade package. */
export function buildBills(
  project: BoqProject,
  state: BoqState,
  view: View,
): Bill[] {
  const { items } = project;
  const keys: (number | string)[] =
    view === "nrm2"
      ? Object.keys(project.nrm)
          .map(Number)
          .filter((s) => items.some((i) => i.s === s))
      : project.trades.filter((tr) => items.some((i) => i.tr === tr));
  return keys.map((k, bi) => {
    const its = items.filter((i) => (view === "nrm2" ? i.s === k : i.tr === k));
    const subs: Bill["subs"] = [];
    its.forEach((i) => {
      const s = i.sub || "General";
      let g = subs.find((x) => x.sub === s);
      if (!g) {
        g = { sub: s, items: [] };
        subs.push(g);
      }
      g.items.push(i);
    });
    let n = 0;
    const refs: Record<string, string> = {};
    subs.forEach((g) =>
      g.items.forEach((i) => {
        if (!isEx(state, i)) {
          refs[i.id] = LETTERS[n] || "Z" + (n + 1);
          n++;
        }
      }),
    );
    const title = view === "nrm2" ? project.nrm[k as number] : String(k);
    const subtitle =
      view === "nrm2"
        ? `NRM2 Work Section ${k}`
        : `Trade package · ${[...new Set(its.map((i) => i.s))].map((s) => "WS " + s).join(", ")}`;
    return { no: bi + 1, key: k, title, subtitle, subs, refs };
  });
}

/** The item's bill reference, e.g. 4/B. */
export function itemRef(
  project: BoqProject,
  state: BoqState,
  view: View,
  it: Item,
): string {
  const b = buildBills(project, state, view).find((b) =>
    b.subs.some((g) => g.items.includes(it)),
  );
  if (!b) return it.id;
  return isEx(state, it) ? `${b.no}/–` : `${b.no}/${b.refs[it.id]}`;
}

export function amountOf(state: BoqState, it: Item): number | null {
  const r = state.rates[it.id];
  if (r == null || isEx(state, it)) return null;
  return qtyOf(state, it).q * r;
}

export function billTotal(state: BoqState, b: Bill): number | null {
  let tot = 0,
    any = false;
  b.subs.forEach((g) =>
    g.items.forEach((i) => {
      const a = amountOf(state, i);
      if (a != null) {
        tot += a;
        any = true;
      }
    }),
  );
  return any ? tot : null;
}

export function summaryData(project: BoqProject, state: BoqState, view: View) {
  const bills = buildBills(project, state, view).map((b) => ({
    bill: b.no,
    title: b.title,
    total: billTotal(state, b),
  }));
  const sub = bills.reduce((a, b) => a + (b.total || 0), 0);
  const ohp = state.ohp != null ? (sub * state.ohp) / 100 : 0;
  return {
    bills,
    subtotal: sub,
    ohp_percent: state.ohp,
    ohp_amount: ohp,
    total_excl_vat: sub + ohp,
  };
}

/* ---------- formatting ---------- */

export const money = (v: number | null | undefined) =>
  v == null || isNaN(v)
    ? ""
    : v.toLocaleString("en-GB", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

export const fmtQ = (q: number, u: string) =>
  u === "nr" || u === "item" ? String(q) : Number(q).toFixed(2);

/* ---------- counts ---------- */

/** Items still in the schedule (not excluded). */
export const liveItems = (project: BoqProject, state: BoqState) =>
  project.items.filter((i) => !isEx(state, i));

/** Low-confidence items with no issue of their own, lowest first. */
export function lowConfidenceItems(project: BoqProject, state: BoqState) {
  return liveItems(project, state)
    .filter(
      (i) =>
        !(i.iss && project.issues[i.iss]) &&
        ["provisional", "needs_review"].includes(statusOf(project, state, i)),
    )
    .sort((a, b) => a.c - b.c);
}

/** The Review queue count: open issues plus low-confidence items. */
export const reviewCount = (project: BoqProject, state: BoqState) =>
  Object.keys(project.issues).filter((k) => issueOpen(project, state, k))
    .length + lowConfidenceItems(project, state).length;
