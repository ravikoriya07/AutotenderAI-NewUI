import { useState } from "react";
import type { Tender } from "./TenderIntake";

const parts = [
  ["priceQuality", "Price / Quality"],
  ["socialValue", "Social value"],
] as const;
type Key = (typeof parts)[number][0];

export function EvaluationCriteria({
  tender,
  onChange,
}: {
  tender: Tender;
  onChange: (key: Key, value: string) => void;
}) {
  const [editing, setEditing] = useState(
    !tender.priceQuality || !tender.socialValue,
  );
  const split = tender.priceQuality?.trim(),
    social = tender.socialValue?.trim();
  const inclusion = tender.evidence?.priceQuality?.inclusion;
  const included = Boolean(
    inclusion &&
    split?.toLowerCase().includes(inclusion.quality + "% quality") &&
    social === inclusion.social + "%",
  );
  const sourceRows: {
    label: string;
    quote: string;
    file: string;
    page?: number;
    sheet?: string;
  }[] = parts.flatMap(([key, label]) => {
    const e = tender.evidence?.[key];
    return e
      ? [{ label, quote: e.quote, file: e.file, page: e.page, sheet: e.sheet }]
      : [];
  });
  if (inclusion && included)
    sourceRows.push({
      label: "Quality weighting",
      quote: inclusion.quote,
      file: tender.evidence!.priceQuality!.file,
      page: inclusion.page,
      sheet: undefined,
    });
  return (
    <section
      aria-label="Evaluation criteria"
      className="rounded-xl border border-neutral-200 px-3 py-3 sm:col-span-2"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Evaluation criteria</h3>
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
          className="text-xs font-semibold text-blue-700"
        >
          {editing ? "Done" : "Edit criteria"}
        </button>
      </div>
      {editing ? (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {parts.map(([key, label]) => (
            <label key={key} className="text-xs text-neutral-600">
              {label}
              <input
                id={"intake-" + key}
                className="mt-1 block w-full rounded-lg border border-neutral-300 p-2 text-sm"
                value={tender[key] ?? ""}
                placeholder={
                  key === "priceQuality"
                    ? "Price and quality split"
                    : "Social value weighting"
                }
                onChange={(e) => onChange(key, e.target.value)}
              />
            </label>
          ))}
        </div>
      ) : (
        <p className="mt-1 text-sm">
          {split || "Price / quality to review"}
          {included ? ", including " : " · "}
          {social
            ? included
              ? social + " social value"
              : "Social value " + social
            : "Social value to review"}
        </p>
      )}
      {sourceRows.length > 0 && (
        <details className="mt-2 text-xs text-neutral-600">
          <summary className="cursor-pointer text-blue-700">Sources</summary>
          <div className="mt-2 grid gap-2">
            {sourceRows.map((row) => (
              <div key={row.label} className="rounded-lg bg-neutral-50 p-2">
                <strong>{row.label}</strong> · {row.file.split("/").pop()}
                {row.page ? " · p. " + row.page : ""}
                {row.sheet ? " · " + row.sheet : ""}
                <p className="mt-1">{row.quote}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
