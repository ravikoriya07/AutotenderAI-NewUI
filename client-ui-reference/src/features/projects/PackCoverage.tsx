import { useEffect, useMemo, useState } from "react";
import type { Tender, TenderRecord } from "./TenderIntake";
import { checkPack, missingDocumentNames, type Requirement } from "./checkPack";
import { getSources, getSourceText } from "../../shared/sourceStore";
import { officeText } from "../../shared/officeText";
import { pdfText } from "../../shared/pdfText";
import { documentPath } from "../../shared/tenderPack";
import { QueryDraft } from "./QueryDraft";

export function PackCoverage({
  tender,
  onSave,
  children,
}: {
  children?: React.ReactNode;
  tender: Tender;
  onSave?: (value: Tender) => boolean;
}) {
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    let live = true;
    setTexts({});
    setLoadError(false);
    setLoading(true);
    async function load() {
      const stored = await getSourceText(tender.id);
      const sourceNames = tender.files
        .filter(
          (f) =>
            /\b(index|contents|instructions? (?:for|to) tender|tender return checklist|submission checklist)\b/i.test(
              f.name.split("/").pop() || "",
            ) && !stored[f.name],
        )
        .map((f) => f.name);
      if (sourceNames.length) {
        for (const file of await getSources(tender.id)) {
          if (!live) return;
          const name = documentPath(file);
          if (!sourceNames.includes(name)) continue;
          try {
            if (/\.pdf$/i.test(name))
              stored[name] = (await pdfText(file, () => {})).text;
            else if (/\.docx$/i.test(name))
              stored[name] = await officeText(file);
          } catch {
            if (live) setLoadError(true);
          }
        }
      }
      if (live) setTexts(stored);
    }
    void load()
      .catch(() => {
        if (live) setLoadError(true);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [tender.id, tender.files]);
  const checks = useMemo(() => checkPack(tender, texts), [tender, texts]);
  const issued = checks.filter((r) => r.kind === "issued"),
    returns = checks.filter((r) => r.kind === "return");
  const saved = tender.registers?.documentChecklist ?? [];
  const status = (r: Requirement) =>
    saved.find((s) => s.id === r.id)?.status ??
    (r.kind === "return"
      ? "To verify"
      : r.matched
        ? "Located"
        : "Check with issuer");
  const unresolved = issued.filter(
    (r) => !r.matched && status(r) !== "Complete",
  );
  const reviewed = returns.filter((r) =>
    ["Complete", "Not applicable"].includes(status(r)),
  ).length;
  function setStatus(row: Requirement, value: string) {
    if (!onSave) return;
    const update: TenderRecord = {
      id: row.id,
      name: row.name,
      detail: row.detail + " · " + row.source,
      status: value,
    };
    const next = [...saved.filter((r) => r.id !== row.id), update];
    onSave({
      ...tender,
      registers: { ...tender.registers, documentChecklist: next },
    });
  }
  function item(row: Requirement) {
    const options =
      row.kind === "return"
        ? ["To verify", "In preparation", "Complete", "Not applicable"]
        : ["Check with issuer", "Complete"];
    return (
      <li
        key={row.id}
        className="flex flex-wrap items-start gap-3 border-t border-neutral-200 py-3"
      >
        <div className="min-w-0 flex-1">
          <strong className="block text-sm">{row.name}</strong>
          <p className="mt-1 break-words text-xs text-neutral-600">
            {row.detail}
          </p>
          <small className="text-xs text-neutral-500">{row.source}</small>
        </div>
        {onSave ? (
          <select
            aria-label={row.name + " status"}
            className="rounded-lg border border-neutral-200 px-2 py-1 text-xs"
            value={status(row)}
            onChange={(e) => setStatus(row, e.target.value)}
          >
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : (
          <small>{status(row)}</small>
        )}
      </li>
    );
  }
  const missing = useMemo(
    () => missingDocumentNames(tender, texts, unresolved),
    [tender, texts, checks],
  );
  return (
    <section aria-label="Tender pack checks" className="space-y-4">
      <h2 className="font-display text-lg font-bold">Missing Documents</h2>
      {loading ? (
        <p role="status">Checking documents…</p>
      ) : missing.length ? (
        <>
          <p className="text-sm text-neutral-500">
            Not found in the uploaded pack
          </p>
          <ul
            aria-label="Missing document names"
            className="list-disc space-y-2 pl-5 text-sm font-semibold"
          >
            {missing.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-neutral-500">
          {tender.files.length
            ? "No missing documents identified."
            : "Upload tender files to check for missing documents."}
        </p>
      )}
      <details className="border-t border-neutral-200 pt-3">
        <summary className="cursor-pointer text-xs font-semibold text-neutral-500">
          Review checklist
        </summary>
        <div className="mt-3 space-y-3">
          {loadError && (
            <p role="status" className="text-sm">
              Full text could not be loaded. Checks use saved previews.
            </p>
          )}
          <div className="rounded-xl border border-neutral-200 p-4">
            <h3 className="font-semibold">Issued pack</h3>
            <p className="my-1 text-sm text-neutral-600">
              {issued.length
                ? issued.filter((r) => r.matched).length +
                  " of " +
                  issued.length +
                  " coded index entries matched to current files."
                : "No coded entries recognised in the available index text."}
            </p>
            {!!unresolved.length && <ul>{unresolved.map(item)}</ul>}
            {issued.length > 0 && (
              <details>
                <summary className="cursor-pointer text-xs font-semibold text-blue-700">
                  Check index references
                </summary>
                <ul className="mt-2 max-h-60 overflow-auto">
                  {issued.map((r) =>
                    !r.matched && status(r) === "Complete" ? (
                      item(r)
                    ) : (
                      <li
                        key={r.id}
                        className="border-t border-neutral-200 py-2 text-xs"
                      >
                        <b>{r.name}</b>
                        <p>
                          {r.matched ? r.detail : status(r)} · {r.source}
                        </p>
                      </li>
                    ),
                  )}
                </ul>
              </details>
            )}
          </div>
          {returns.length > 0 && (
            <div className="rounded-xl border border-neutral-200 p-4">
              <h3 className="font-semibold">Bidder submissions</h3>
              <p className="my-1 text-sm text-neutral-600">
                {reviewed} of {returns.length} reviewed against the return
                checklist. Confirm completed responses here.
              </p>
              <ul>{returns.map(item)}</ul>
            </div>
          )}
          <QueryDraft project={tender.title} missing={missing} />
          {children}
        </div>
      </details>
    </section>
  );
}
