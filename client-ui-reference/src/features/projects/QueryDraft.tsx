import { useState } from "react";
export function QueryDraft({
  project,
  missing,
}: {
  project: string;
  missing: string[];
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  if (!missing.length) return null;
  return (
    <section className="mb-4">
      <button
        className="action-secondary"
        onClick={() => {
          setDraft(
            `Subject: ${project} – missing tender information\n\nDear tender team,\n\nWhile reviewing the tender documents for ${project}, we could not locate the following:\n\n${missing.map((name) => "• " + name).join("\n")}\n\nCould you please provide these documents or confirm where we can find them?\n\nKind regards,\nBid team`,
          );
          setMessage("");
        }}
      >
        Draft client query
      </button>
      {draft !== null && (
        <div className="mt-3 space-y-2">
          <label className="block text-sm font-semibold">
            Email or portal query
            <textarea
              className="field mt-2"
              rows={9}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <button
            className="action-secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                setMessage("Copied to clipboard.");
              } catch {
                setMessage("Select and copy the draft above.");
              }
            }}
          >
            Copy draft
          </button>{" "}
          <button onClick={() => setDraft(null)} className="action-secondary">
            Close
          </button>
          <span role="status" className="ml-2 text-xs">
            {message}
          </span>
        </div>
      )}
    </section>
  );
}
