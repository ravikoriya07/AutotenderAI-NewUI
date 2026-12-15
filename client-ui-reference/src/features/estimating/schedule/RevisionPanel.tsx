import type { ScheduleRow } from "../work";

const fields = ["description", "qty", "unit", "trade", "package"] as const;
type Change = {
  ref: string;
  kind: "Added" | "Amended" | "Deleted" | "Unchanged";
  before?: ScheduleRow;
  after?: ScheduleRow;
};
// Duplicate item numbers are common across sheets. Match their descriptions
// first so inserting a duplicate does not shift existing pricing references.
export function alignRevision(before: ScheduleRow[], incoming: ScheduleRow[]) {
  const groups = new Map<string, ScheduleRow[]>(),
    pending = new Map<string, ScheduleRow[]>();
  const key = (r: ScheduleRow) => r.sourceRef || r.ref;
  for (const [rows, map] of [
    [before, groups],
    [incoming, pending],
  ] as const) {
    for (const r of rows) {
      const k = key(r);
      const items = map.get(k) || [];
      items.push(r);
      map.set(k, items);
    }
  }
  const assigned = new Map<ScheduleRow, ScheduleRow>(),
    reserved = new Set(before.map((r) => r.ref));
  for (const [k, items] of pending) {
    const available = [...(groups.get(k) || [])];
    for (const r of items) {
      const index = available.findIndex(
        (old) =>
          old.description.trim() === r.description.trim() &&
          old.section === r.section,
      );
      if (index >= 0) assigned.set(r, available.splice(index, 1)[0]);
    }
    for (const r of items)
      if (!assigned.has(r) && available.length)
        assigned.set(r, available.shift()!);
  }
  return incoming.map((r) => {
    const old = assigned.get(r);
    if (old) {
      const preserve =
        old.manualTrade ||
        r.trade === "Unassigned" ||
        (old.description === r.description && old.trade === r.trade);
      return {
        ...r,
        ref: old.ref,
        ...(preserve
          ? {
              trade: old.trade,
              package: old.package,
              manualTrade: old.manualTrade,
              confidence: old.confidence,
            }
          : {}),
        support: (old.support || r.support)?.filter(
          (s) => s.trade !== (preserve ? old.trade : r.trade),
        ),
      };
    }
    let ref = r.ref,
      n = 1;
    while (reserved.has(ref)) ref = key(r) + " [" + ++n + "]";
    reserved.add(ref);
    return { ...r, ref };
  });
}
export function compareRows(
  before: ScheduleRow[],
  after: ScheduleRow[],
): Change[] {
  const previous = new Map(before.map((r) => [r.ref, r]));
  const changes: Change[] = after.map((r) => {
    const old = previous.get(r.ref);
    previous.delete(r.ref);
    return {
      ref: r.ref,
      before: old,
      after: r,
      kind: !old
        ? "Added"
        : fields.some((k) => old[k] !== r[k])
          ? "Amended"
          : "Unchanged",
    };
  });
  for (const old of previous.values())
    changes.push({ ref: old.ref, kind: "Deleted", before: old });
  return changes;
}
export function revisionTable(changes: Change[]) {
  return [
    [
      "Change",
      "Ref",
      "Previous description",
      "Revised description",
      "Previous quantity",
      "Revised quantity",
      "Previous unit",
      "Revised unit",
      "Previous trade",
      "Revised trade",
      "Previous package",
      "Revised package",
    ],
    ...changes.map((c) => [
      c.kind,
      c.ref,
      ...(["description", "qty", "unit", "trade", "package"] as const).flatMap(
        (k) => [c.before?.[k] || "", c.after?.[k] || ""],
      ),
    ]),
  ];
}
export function RevisionGroups({ changes }: { changes: Change[] }) {
  return (
    <div className="sow-groups">
      {(["Added", "Amended", "Deleted", "Unchanged"] as const).map((kind) => {
        const items = changes.filter((c) => c.kind === kind);
        return (
          <details key={kind} open={kind !== "Unchanged" && items.length > 0}>
            <summary>
              {kind}
              <b>{items.length}</b>
            </summary>
            {items.map((c) => (
              <article key={c.ref}>
                <strong>
                  {c.ref} · {c.after?.trade || c.before?.trade}
                </strong>
                {c.kind === "Amended" ? (
                  fields
                    .filter((k) => c.before?.[k] !== c.after?.[k])
                    .map((k) => (
                      <p key={k}>
                        <b>{k}</b> <del>{c.before?.[k] || "—"}</del> →{" "}
                        <ins>{c.after?.[k] || "—"}</ins>
                      </p>
                    ))
                ) : (
                  <p>{(c.after || c.before)?.description}</p>
                )}
              </article>
            ))}
          </details>
        );
      })}
    </div>
  );
}
