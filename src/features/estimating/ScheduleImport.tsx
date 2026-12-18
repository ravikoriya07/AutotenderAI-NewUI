import { useState } from "react";
import { toast } from "@/shared/toast";
import { officeText } from "../../shared/officeText";
import { readWork, saveWork, saveSchedule, type ScheduleRow } from "./work";
function fields(text: string, separator: string) {
  const lines: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === separator) {
      row.push(cell.trim());
      cell = "";
    } else if (!quoted && c === "\n") {
      row.push(cell.trim());
      if (row.some(Boolean)) lines.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw Error("A quoted CSV field is incomplete.");
  row.push(cell.trim());
  if (row.some(Boolean)) lines.push(row);
  return lines;
}
export function ScheduleImport({
  id,
  rows,
}: {
  id: string;
  rows: ScheduleRow[];
}) {
  const [candidate, setCandidate] = useState<ScheduleRow[] | null>(null),
    [message, setMessage] = useState(""),
    [name, setName] = useState("");
  async function review(file?: File) {
    setCandidate(null);
    setMessage("");
    if (!file) return;
    try {
      const contents = /\.xlsx$/i.test(file.name)
        ? await officeText(file)
        : await file.text();
      const textLines = contents.replace(/^\uFEFF/, "").split("\n");
      const headerAt = textLines.findIndex(
        (line) =>
          /(?:^|[,;\t"])(?:ref|reference)(?:$|[,;\t"])/i.test(line.trim()) &&
          /description|work item/i.test(line),
      );
      if (headerAt < 0)
        throw Error(
          "Could not find the schedule header. Include Ref, Description, Quantity and Unit.",
        );
      const body = textLines.slice(headerAt).join("\n"),
        first = textLines[headerAt];
      const sep = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
      const [header, ...lines] = fields(body, sep);
      const column = (names: string[]) =>
        header?.findIndex((c) => names.includes(c.trim().toLowerCase())) ?? -1;
      const ref = column(["ref", "reference"]),
        desc = column(["description", "work item"]),
        qty = column(["qty", "quantity"]),
        unit = column(["unit"]),
        trade = column(["trade"]),
        pkg = column(["package", "work package"]);
      if (ref < 0 || desc < 0 || qty < 0 || unit < 0)
        throw Error(
          "The header needs Ref, Description, Quantity and Unit. Trade and Package are optional.",
        );
      const next = lines.map((line) => ({
        ref: line[ref] || "",
        description: line[desc] || "",
        qty: line[qty] || "",
        unit: line[unit] || "",
        trade: line[trade] || "Unassigned",
        package: line[pkg] || line[trade] || "Unassigned",
        confidence: line[trade] ? 100 : 0,
      }));
      if (
        !next.length ||
        next.some((r) => !r.ref || !r.description) ||
        new Set(next.map((r) => r.ref)).size !== next.length
      )
        throw Error(
          "Each work item needs a unique reference and a description.",
        );
      setCandidate(next);
      setName(file.name);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Could not read this schedule.",
      );
    }
  }
  const diff: string[] = [];
  if (candidate) {
    const previous = new Map(rows.map((r) => [r.ref, r]));
    for (const r of candidate) {
      const old = previous.get(r.ref);
      if (!old) diff.push("Added " + r.ref + " · " + r.description);
      else
        for (const key of [
          "description",
          "qty",
          "unit",
          "trade",
          "package",
        ] as const)
          if (old[key] !== r[key])
            diff.push(r.ref + " · " + key + ": " + old[key] + " → " + r[key]);
      previous.delete(r.ref);
    }
    for (const r of previous.values())
      diff.push("Removed " + r.ref + " · " + r.description);
  }
  return (
    <div className="rounded-xl border border-neutral-200 p-4">
      <label className="text-sm font-semibold">
        Compare a revised schedule
        <input
          className="field mt-2"
          type="file"
          accept=".csv,.tsv,.xlsx"
          onChange={(e) => void review(e.target.files?.[0])}
        />
      </label>
      <p className="text-xs text-neutral-500">
        Match work items by reference across CSV, TSV or Excel schedules.
      </p>
      {candidate && (
        <>
          <p>
            {diff.length} changes in {name}
          </p>
          <ul className="max-h-60 overflow-auto text-sm">
            {diff.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
          <button
            disabled={!diff.length}
            className="action-dark"
            onClick={() => {
              try {
                saveSchedule(id, candidate);
                saveWork(id, (w) => ({
                  ...w,
                  revisions: [
                    ...w.revisions,
                    new Date().toLocaleDateString("en-GB") + " · " + name,
                    ...diff,
                  ],
                }));
                setCandidate(null);
                toast.success("Revised schedule applied.");
              } catch {
                toast.error("Could not save the revision.");
              }
            }}
          >
            Apply reviewed revision
          </button>
        </>
      )}
      {/* Only the file check; Apply results are toasts. */}
      <p role="alert" className="text-xs">
        {message}
      </p>
      {readWork(id).revisions.length > 0 && (
        <details>
          <summary>Saved changes</summary>
          {readWork(id).revisions.map((v, i) => (
            <p className="text-xs" key={i}>
              {v}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
