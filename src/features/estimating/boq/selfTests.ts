// Engine self-tests, as in the client's prototype: unit tests for the
// measurement rules and validators, run against the same functions that build
// the schedule. They use the drawing values, so typed inputs never fail them.
import {
  NRM2_ALL,
  baseStatus,
  defaultInputs,
  evalExpr,
  isEx,
  summaryData,
  units,
} from "./engine";
import { checks, derive } from "./example";
import type { BoqProject, BoqState, Inputs, View } from "./types";

/** [test, expected, got, passed] */
export type TestRow = [string, string, string, boolean];

export function runSelfTests(
  project: BoqProject,
  state: BoqState,
  view: View,
): TestRow[] {
  const base = defaultInputs(project);
  const T = project.example ? exampleTests(project, state, base) : [];
  T.push(...genericTests(project, state, view, base));
  return T;
}

/** Summary with test rates and 10% OHP, leaving the real ones alone. */
function testSummary(
  project: BoqProject,
  state: BoqState,
  view: View,
  rates: Record<string, number>,
) {
  return summaryData(project, { ...state, rates, ohp: 10 }, view);
}

function genericTests(
  project: BoqProject,
  state: BoqState,
  view: View,
  base: Inputs,
): TestRow[] {
  const { items, dwg, issues, issueDetail, spec, elements } = project;
  const specIds = new Set(spec.map((s) => s.id));
  const res = items.map((i) => ({ i, r: i.f(base) }));
  const errs = res.filter((x) => x.r.err).map((x) => x.i.id),
    neg = res.filter((x) => x.r.q < 0).map((x) => x.i.id);
  const notes = Object.keys(dwg).filter((k) => /D-\d/.test(k));
  const unused = notes.filter((n) => !items.some((i) => i.dwg.includes(n)));
  const badIss = items.filter((i) => i.iss && !issues[i.iss]).map((i) => i.id);
  const badOpt = Object.entries(issueDetail).flatMap(([k, d]) =>
    (d.opts || []).flatMap((o) =>
      [...(o.excl || []), ...Object.keys(o.desc || {})]
        .filter((id) => !items.some((i) => i.id === id))
        .map((id) => k + ":" + id),
    ),
  );
  let evOk = true;
  try {
    evOk =
      evalExpr("2*(W+D)-dw", { W: 2.04, D: 1.46, dw: 0.82 }) === 6.18 &&
      evalExpr("min(3,max(1,2))", {}) === 2 &&
      evalExpr("a<=b", { a: 1.5, b: 1.46 }) === 0;
  } catch {
    evOk = false;
  }
  const allUnits = items.every((i) =>
    (units as readonly string[]).includes(i.u),
  );
  const specOk = items.every((i) => i.spec.every((s) => specIds.has(s)));
  const refsOk = items.every(
    (i) => i.dwg.every((d) => dwg[d]) && i.els.every((e) => elements[e]),
  );
  const S = testSummary(
    project,
    state,
    view,
    Object.fromEntries(items.slice(0, 3).map((i) => [i.id, 10])),
  );
  return [
    [
      "Expression engine: arithmetic, min/max and comparisons",
      "true",
      String(evOk),
      evOk,
    ],
    [
      "Every item quantity expression evaluates",
      "0 errors",
      errs.length ? errs.join(", ") : "0 errors",
      !errs.length,
    ],
    [
      "No negative quantities",
      "0",
      neg.length ? neg.join(", ") : "0",
      !neg.length,
    ],
    [
      "Every item has a unit in {m, m2, m3, nr, item, t}",
      "true",
      String(allUnits),
      allUnits,
    ],
    [
      "Every spec ref resolves to a parsed clause",
      "true",
      String(specOk),
      specOk,
    ],
    ["Every drawing ref and element resolves", "true", String(refsOk), refsOk],
    [
      "Every numbered drawing note is used by an item",
      notes.length + " notes",
      unused.length ? "unused: " + unused.join(", ") : "all used",
      !unused.length,
    ],
    [
      "Items point only to existing issues",
      "0",
      badIss.join(", ") || "0",
      !badIss.length,
    ],
    [
      "Issue options point only to existing items",
      "0",
      badOpt.join(", ") || "0",
      !badOpt.length,
    ],
    [
      "Every item is in a valid NRM2 work section (1–41)",
      "true",
      String(items.every((i) => NRM2_ALL[i.s])),
      items.every((i) => NRM2_ALL[i.s]),
    ],
    [
      "Summary: OHP added to sub-total of bills",
      "sub × (1 + OHP%)",
      `${S.subtotal.toFixed(2)} + ${S.ohp_amount.toFixed(2)} = ${S.total_excl_vat.toFixed(2)}`,
      Math.abs(S.total_excl_vat - S.subtotal * 1.1) < 0.005,
    ],
  ];
}

function exampleTests(
  project: BoqProject,
  state: BoqState,
  base: Inputs,
): TestRow[] {
  const { items, trades, nrm } = project;
  const Q = derive(base);
  const near = (a: number, b: number, t = 0.0005) => Math.abs(a - b) <= t;
  const item = (id: string) => items.find((i) => i.id === id)!;
  const sev = (I: Inputs) =>
    checks(I, derive(I)).find((c) => c.id === "C1")!.sev;
  const status = (c: number) => baseStatus(project, state, { c });
  const tradeCount = trades.reduce(
    (a, t) => a + items.filter((i) => i.tr === t).length,
    0,
  );
  const notes = [
    "D-01",
    "D-02",
    "D-03",
    "D-04",
    "D-05",
    "D-06",
    "D-07",
    "D-08",
    "D-09",
    "D-10",
  ];
  const notesUsed = notes.every((d) => items.some((i) => i.dwg.includes(d)));
  const specRefs = items
    .filter((i) => !isEx(state, i))
    .every((i) => i.spec.length > 0);
  // The prototype also lists unit, ref and OHP tests here, then drops them
  // because the generic tests already cover them.
  return [
    [
      "Floor area = 2.040 × 1.460",
      "2.978 m²",
      Q.floorArea.toFixed(3),
      near(Q.floorArea, 2.9784),
    ],
    [
      "Perimeter = 2 × (2.040 + 1.460)",
      "7.000 m",
      Q.perim.toFixed(3),
      near(Q.perim, 7),
    ],
    [
      "Cove length deducts door opening",
      "6.180 m",
      Q.coveLen.toFixed(3),
      near(Q.coveLen, 6.18),
    ],
    [
      "Gross wall area = perimeter × 2.215",
      "15.505 m²",
      Q.wallsGross.toFixed(3),
      near(Q.wallsGross, 15.505),
    ],
    [
      "Shower tiling, 3 faces: (1.46 + 2×0.82) × 2.215",
      "6.866 m²",
      Q.tileShower.toFixed(3),
      near(Q.tileShower, 6.8665),
    ],
    [
      "Painted walls never negative",
      ">= 0",
      derive({ ...base, tileFaces: 3, H: 0.5 }).paintWalls.toFixed(3),
      derive({ ...base, H: 0.5 }).paintWalls >= 0,
    ],
    [
      "Painted + tiled + splash + door = gross",
      "15.505",
      (Q.paintWalls + Q.tileShower + Q.splash + Q.doorArea).toFixed(3),
      near(Q.paintWalls + Q.tileShower + Q.splash + Q.doorArea, Q.wallsGross),
    ],
    [
      "SLC + former = floor area",
      Q.floorArea.toFixed(3),
      (Q.slcArea + Q.trayArea).toFixed(3),
      near(Q.slcArea + Q.trayArea, Q.floorArea),
    ],
    [
      "Tray 1500 > depth 1460 raises conflict C1",
      "bad",
      sev(base),
      sev(base) === "bad",
    ],
    [
      "Conflict C1 clears when depth = 1.550",
      "ok",
      sev({ ...base, D: 1.55 }),
      sev({ ...base, D: 1.55 }) === "ok",
    ],
    [
      "Status thresholds: 0.90 → auto",
      "auto",
      status(0.9),
      status(0.9) === "auto",
    ],
    [
      "Status thresholds: 0.70 → needs_review",
      "needs_review",
      status(0.7),
      status(0.7) === "needs_review",
    ],
    [
      "Status thresholds: 0.50 → provisional",
      "provisional",
      status(0.5),
      status(0.5) === "provisional",
    ],
    [
      "Excluded item (shower seat) has qty 0",
      "0",
      String(item("S5").f(base).q),
      item("S5").f(base).q === 0,
    ],
    [
      "Every non-excluded item has ≥1 spec ref",
      "true",
      String(specRefs),
      specRefs,
    ],
    [
      "NRM2 and trade views contain the same items",
      String(items.length),
      String(tradeCount),
      tradeCount === items.length && items.every((i) => nrm[i.s]),
    ],
    [
      "Isolating valves = WHB 2 + WC 1 + shower 1",
      "4",
      String(item("M4").f(base).q),
      item("M4").f(base).q === 4,
    ],
    [
      "Every drawing spec item D-01…D-10 is used",
      "true",
      String(notesUsed),
      notesUsed,
    ],
    [
      "Scale check: 2040 mm at 1:30, 110 dpi ≈ 295 px",
      "294.5 ± 2",
      ((2040 / 30 / 25.4) * 110).toFixed(1),
      Math.abs((2040 / 30 / 25.4) * 110 - 295) < 2,
    ],
  ];
}
