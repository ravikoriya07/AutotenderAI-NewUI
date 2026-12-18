import { useEffect, useState } from "react";
import { aiAvailable, askAI } from "../../shared/ai";
import { toast } from "@/shared/toast";
export function SupplierContact({
  name,
  trade,
}: {
  name: string;
  trade: string;
}) {
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [suggestion, setSuggestion] = useState(""),
    [source, setSource] = useState("");
  useEffect(() => {
    void aiAvailable().then(setReady);
  }, []);
  return (
    <div className="mt-2 text-xs">
      {ready ? (
        <button
          type="button"
          className="action-secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const result = await askAI<{ answer: string; source: string }>(
                "supplier",
                JSON.stringify({ company: name, trade }),
              );
              setSuggestion(
                String(result.answer || "No verified contact found."),
              );
              setSource(
                /^https?:\/\//i.test(result.source) ? result.source : "",
              );
            } catch {
              setSuggestion("");
              setSource("");
              toast.error("Could not look up this supplier.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Looking up contact…" : "Suggest public contact"}
        </button>
      ) : (
        <a
          href={
            "https://www.google.com/search?q=" +
            encodeURIComponent(name + " " + trade + " UK official contact")
          }
          target="_blank"
          rel="noreferrer"
          className="text-blue-700 underline"
        >
          Find official contact
        </a>
      )}
      {suggestion && (
        <p>
          {suggestion}{" "}
          {source && (
            <a
              href={source}
              rel="noreferrer"
              target="_blank"
              className="underline"
            >
              Source
            </a>
          )}
        </p>
      )}
    </div>
  );
}
