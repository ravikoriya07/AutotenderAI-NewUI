import type { Tender } from "./TenderIntake";
import { getSourceText } from "../../shared/sourceStore";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

const topics: Record<string, RegExp> = {
  "Submission requirements":
    /\b(?:tenderers?|bidders?|suppliers?|contractors?) (?:must|shall|are required to) (?:include|submit|provide|return|complete|upload)|\b(?:tenders?|returns?) must be (?:submitted|accompanied|returned)/i,
  "Dates and milestones":
    /\b(?:deadline|return date|mobilisation period|date of possession|practical completion|clarifications deadline|site visit)\b/i,
  "Contract and insurance":
    /\b(?:liquidated damages|defects liability|professional indemnity|public liability|retention percentage|performance bond|collateral warrant(?:y|ies))\b/i,
  "Price and evaluation":
    /\b(?:price weighting|quality assessment|social value score|evaluation criteria|contract sum|estimated (?:contract )?value|pricing schedule)\b/i,
};
const pageSize = 10;
export function TenderDocuments({
  tender,
  initialFileIndex = -1,
  showHeading = true,
}: {
  tender: Tender;
  initialFileIndex?: number;
  showHeading?: boolean;
}) {
  const [page, setPage] = useState(
    Math.floor(Math.max(0, initialFileIndex) / pageSize),
  );
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all");
  const [topic, setTopic] = useState("");
  const [opened, setOpened] = useState(initialFileIndex),
    [part, setPart] = useState(0);
  const [stored, setStored] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setStored({});
    setError(false);
    if (tender.files.some((f) => f.fullTextStored))
      void getSourceText(tender.id)
        .then((text) => {
          if (active) setStored(text);
        })
        .catch(() => {
          if (active) setError(true);
        });
    return () => {
      active = false;
    };
  }, [tender.id, tender.files]);
  const term = useDeferredValue(query.trim().toLowerCase());
  const results = useMemo(
    () =>
      tender.files.flatMap((f, fileIndex) => {
        if (filter === "check" && f.readable && !f.gaps?.length) return [];
        if (
          filter === "pricing" &&
          !/pric|budget|bill of quantit|schedule of rates|cost plan/i.test(
            f.name,
          )
        )
          return [];
        const content = stored[f.name] ?? f.text;
        const sections = content.split("\f");
        const pattern = topics[topic];
        const matched = sections
          .map((section, index) => {
            const words = section.replace(/\s+/g, " ");
            return (!term ||
              words.toLowerCase().includes(term) ||
              f.name.toLowerCase().includes(term)) &&
              (!pattern || pattern.test(words))
              ? index
              : -1;
          })
          .filter((n) => n >= 0);
        const match = term || topic ? (matched[0] ?? -1) : -1;
        if (topic && match < 0) return [];
        if (term && match < 0 && !f.name.toLowerCase().includes(term))
          return [];
        return [{ f, fileIndex, sections, match, matched }];
      }),
    [term, topic, filter, tender.files, stored],
  );
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const current = Math.min(page, pages - 1);
  return (
    <section className="mt-5" aria-label="Tender documents">
      {showHeading && <h3 className="mb-2 font-semibold">Tender documents</h3>}
      <div className="mb-2 flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search document text"
          placeholder="Search filenames and extracted text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpened(-1);
            setPage(0);
          }}
          className="min-w-0 grow rounded-xl border border-neutral-300 px-3 py-2 text-sm"
        />
        <select
          value={topic}
          aria-label="Find tender requirements by topic"
          onChange={(e) => {
            setTopic(e.target.value);
            setOpened(-1);
            setPage(0);
          }}
          className="rounded-xl border border-neutral-300 px-2 text-sm"
        >
          <option value="">All topics</option>
          {Object.keys(topics).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          value={filter}
          aria-label="Filter documents"
          onChange={(e) => {
            setFilter(e.target.value);
            setOpened(-1);
            setPage(0);
          }}
          className="rounded-xl border border-neutral-300 px-2 text-sm"
        >
          <option value="all">All documents</option>
          <option value="pricing">Pricing files</option>
          <option value="check">Needs review</option>
        </select>
      </div>
      {error && (
        <p role="alert">
          Stored full text could not be loaded. Showing saved previews.
        </p>
      )}
      <p className="mb-2 text-xs text-neutral-600">
        {results.length} of {tender.files.length} documents
      </p>
      <div className="max-h-96 overflow-auto space-y-2">
        {results
          .slice(current * pageSize, (current + 1) * pageSize)
          .map(({ f, fileIndex, sections, match, matched }) => {
            const key = fileIndex,
              active = opened === key;
            const n = Math.min(part, sections.length - 1);
            const text = sections[n]?.trim() || "";
            const label = (index: number) =>
              f.pages
                ? "Page " + (index + 1)
                : sections[index]?.trimStart().match(/^Sheet: ([^\n]+)/)?.[1] ||
                  "Section " + (index + 1);
            const sample =
              match < 0
                ? ""
                : sections[active ? n : match].replace(/\s+/g, " ");
            const needle =
              term || (topic ? sample.match(topics[topic])?.[0] : "") || "";
            const at = needle
              ? sample.toLowerCase().indexOf(needle.toLowerCase())
              : -1;
            return (
              <article
                className="rounded-xl border border-neutral-200 p-3 text-sm"
                key={key}
              >
                <button
                  type="button"
                  aria-expanded={active}
                  title={f.name}
                  className="block w-full break-words text-left font-semibold"
                  onClick={() => {
                    setOpened(active ? -1 : key);
                    setPart(Math.max(0, match));
                  }}
                >
                  {f.name.split(/[\\/]/).pop()}
                </button>
                {active && f.name.includes("/") && (
                  <p className="mt-1 break-all text-xs text-neutral-500">
                    {f.name.slice(0, f.name.lastIndexOf("/"))}
                  </p>
                )}
                <p className="mt-1 text-xs text-neutral-600">
                  {f.note ||
                    (f.readable ? "Text available" : "Source file attached")}
                  {f.pages ? " · " + f.pages + " pages" : ""}
                  {f.ocrPages ? " · OCR " + f.ocrPages : ""}
                </p>
                {at >= 0 && (
                  <p className="mt-1 text-xs">
                    <b>{label(active ? n : match)}</b> ·{" "}
                    {sample.slice(Math.max(0, at - 45), at)}
                    <mark>{sample.slice(at, at + needle.length)}</mark>
                    {sample.slice(at + needle.length, at + needle.length + 80)}
                  </p>
                )}
                {active && (
                  <>
                    {sections.length > 1 && (
                      <select
                        className="my-2 max-w-full"
                        aria-label="Document page or sheet"
                        value={n}
                        onChange={(e) => setPart(Number(e.target.value))}
                      >
                        {sections.map((_, j) => (
                          <option key={j} value={j}>
                            {label(j)}
                            {(term || topic) && matched.includes(j)
                              ? " · match"
                              : ""}
                          </option>
                        ))}
                      </select>
                    )}
                    <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words text-xs">
                      {text || "No readable text in this section."}
                    </pre>
                  </>
                )}
              </article>
            );
          })}
      </div>
      {pages > 1 && (
        <nav
          aria-label="Document pages"
          className="mt-3 flex items-center justify-between gap-2 text-xs"
        >
          <button
            type="button"
            disabled={current === 0}
            className="rounded-lg border border-neutral-200 px-3 py-2"
            onClick={() => {
              setPage(current - 1);
              setOpened(-1);
            }}
          >
            Previous
          </button>
          <span>
            Page {current + 1} of {pages}
          </span>
          <button
            type="button"
            disabled={current === pages - 1}
            className="rounded-lg border border-neutral-200 px-3 py-2"
            onClick={() => {
              setPage(current + 1);
              setOpened(-1);
            }}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
