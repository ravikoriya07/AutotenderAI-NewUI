import { descOf, itemRef } from "./engine";
import type { BoqProject, BoqState, IssueSide, View } from "./types";

/**
 * Review queue rules from the prototype: which issues are decided, and the
 * query email to the surveyor once every issue has a decision.
 */

/** Resolved, queried, or cleared by the inputs. */
export function issueDecided(project: BoqProject, state: BoqState, k: string) {
  const S = state.issueState[k],
    D = project.issueDetail[k];
  return !!(S && (S.resolved || S.query)) || !!D?.clears?.(state.inputs);
}

/** Issues with a query raised and no decision since. */
export const queriedIssues = (project: BoqProject, state: BoqState) =>
  Object.keys(project.issues).filter((k) => {
    const S = state.issueState[k];
    return S?.query && !S.resolved;
  });

/** Changes whenever the drafted email would change. */
export const emailSig = (project: BoqProject, state: BoqState) =>
  JSON.stringify([
    queriedIssues(project, state),
    Object.keys(project.issues).map((k) => state.issueState[k]?.label ?? null),
    Object.keys(state.descOverrides).length,
    state.excl.length,
  ]);

export function buildEmail(
  project: BoqProject,
  state: BoqState,
  view: View,
  qk: string[],
) {
  const m = project.meta;
  const L: string[] = [];
  const subject = `Tender queries – ${m.address || m.project || "project"}${m.drawing ? " – " + m.drawing : ""}`;
  L.push("Dear Surveyor,", "");
  L.push(`Re: ${[m.project, m.address].filter(Boolean).join(" – ")}`);
  if (m.drawing || m.specification)
    L.push(
      `Documents: ${[m.drawing ? "Drawing " + m.drawing : "", m.specification ? "Specification " + m.specification : ""].filter(Boolean).join("; ")}`,
    );
  L.push(
    "",
    `Before we finalise our tender we need your confirmation on the following ${qk.length === 1 ? "point" : qk.length + " points"}. Each affects the items listed and is held open in our schedule until we hear from you.`,
    "",
  );
  const src = (s: IssueSide) =>
    `   ${s.lbl}${s.ref && !String(s.lbl).includes(s.ref) ? " (" + s.ref + ")" : ""}: "${s.txt}"`;
  qk.forEach((k, i) => {
    const I = project.issues[k],
      D = project.issueDetail[k];
    const its = project.items.filter((x) => x.iss === k);
    L.push(`${i + 1}. ${I.title}`);
    if (D?.a?.txt) L.push(src(D.a));
    if (D?.b?.txt) L.push(src(D.b));
    if (its.length)
      L.push(
        `   Items affected: ${its.map((x) => itemRef(project, state, view, x) + " " + descOf(state, x).split(";")[0]).join("; ")}`,
      );
    if (D?.basis) L.push(`   Currently priced on: ${D.basis}`);
    L.push(`   Question: ${I.q}`);
    const opts = (D?.opts || []).filter((o) => !o.query);
    if (opts.length)
      L.push(
        `   Options we have considered: ${opts.map((o, j) => `(${String.fromCharCode(97 + j)}) ${o.lbl.replace(/ \(as priced\)/, "")}`).join("; ")}. Please confirm which applies, or advise otherwise.`,
      );
    L.push("");
  });
  const dec = Object.keys(project.issues).filter(
    (k) => state.issueState[k]?.resolved,
  );
  if (dec.length) {
    L.push(
      "For information, we have priced the following points on the basis stated:",
    );
    dec.forEach((k) =>
      L.push(
        `- ${project.issues[k].title}: ${state.issueState[k].label.replace(/^Decision: /, "")}`,
      ),
    );
    L.push("");
  }
  L.push(
    "We would be grateful for your response at your earliest convenience so that we can finalise and submit the tender.",
    "",
    "Kind regards,",
    "",
  );
  return { subject, body: L.join("\n") };
}
