import { useEffect, useRef, useState } from "react";
import { BoqCard } from "./BoqCard";
import type { BoqSession } from "./useBoqSession";

/** Spec clauses: every parsed clause and the schedule lines it is linked to. */
export function SpecTab({ session }: { session: BoqSession }) {
  const { project, specCat, specFocus, clearSpecFocus } = session;
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  // A clause opened from a spec link is marked for a moment.
  const [lit, setLit] = useState<string | null>(null);
  const cats = [...new Set(project.spec.map((s) => s.cat))];
  const rows = project.spec.filter(
    (s) => specCat === "all" || s.cat === specCat,
  );

  useEffect(() => {
    if (!specFocus) return;
    const id = specFocus.id;
    clearSpecFocus();
    const tr = [...(bodyRef.current?.rows ?? [])].find(
      (r) => r.dataset.id === id,
    );
    if (!tr) return;
    setLit(id);
    tr.scrollIntoView({ block: "center" });
  }, [specFocus, clearSpecFocus]);
  useEffect(() => {
    if (!lit) return;
    const t = setTimeout(() => setLit(null), 1800);
    return () => clearTimeout(t);
  }, [lit]);

  return (
    <BoqCard title="Parsed clauses and their links" className="boq-spec">
      <p className="boq-small boq-muted boq-intro">
        The spec has no clause numbering, so the parser assigns IDs by section
        heading and order. Drawing spec items (D-01…D-10) are project-specific
        and override the general spec where they differ; differences are raised
        as conflicts.
      </p>
      <div className="boq-toolbar">
        <select
          className="boq-select"
          aria-label="Category"
          value={specCat}
          onChange={(e) => session.setSpecCat(e.target.value)}
        >
          <option value="all">All categories</option>
          {cats.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="boq-table-wrap">
        <table className="boq-table boq-spec-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Category</th>
              <th>Clause (extract)</th>
              <th>Linked items</th>
            </tr>
          </thead>
          <tbody ref={bodyRef}>
            {rows.map((s) => {
              const linked = project.items.filter((i) => i.spec.includes(s.id));
              const ni = project.notIncluded.find((n) => n[0] === s.id);
              return (
                <tr
                  key={s.id}
                  data-id={s.id}
                  className={lit === s.id ? "is-sel" : undefined}
                >
                  <td>
                    <b>{s.id}</b>
                  </td>
                  <td className="boq-small">{s.cat}</td>
                  <td className="boq-small">
                    <b>{s.h}</b> – {s.t}
                  </td>
                  <td className="boq-refs">
                    {linked.length ? (
                      linked.map((i) => (
                        <a
                          key={i.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => session.openItem(i.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") session.openItem(i.id);
                          }}
                        >
                          {i.id}
                        </a>
                      ))
                    ) : (
                      <span className="boq-muted boq-small">
                        {ni ? `Not included: ${ni[2]}` : "–"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </BoqCard>
  );
}
