import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";

const steps = [
  ["Reading document", "Parsing file format and extracting content"],
  [
    "Extracting NBS work sections",
    "Scanning for NBS codes: C, D, G, K, L, M, N, T, V, W series",
  ],
  [
    "Identifying section headings & line items",
    "Parsing headings, item references, descriptions and quantities",
  ],
  ["Classifying items to trades", "Mapping sections to DCK trade packages"],
  [
    "Building trade pricing documents",
    "Generating one Excel-ready document per trade",
  ],
] as const;

/** When each next step starts, in ms. A saved split loads fast; a new split takes minutes. */
const timings = {
  fast: [400, 900, 1400, 1900],
  slow: [15000, 35000, 60000, 85000],
};

export function SplitProgress({
  label,
  speed,
  finished,
}: {
  label: string;
  speed: keyof typeof timings;
  finished: boolean;
}) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const timers = timings[speed].map((ms, i) =>
      window.setTimeout(() => setActive(i + 1), ms),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [speed]);
  return (
    <div className="sow-progress" role="status" aria-live="polite">
      <span className="sow-progress-icon">
        <Sparkles size={22} />
      </span>
      <h3>AI is reading your document…</h3>
      <p>{label}</p>
      <ol>
        {steps.map(([title, detail], i) => {
          const state =
            finished || i < active ? "done" : i === active ? "active" : "";
          return (
            <li key={title} className={state}>
              <span className="sow-progress-step">
                {state === "done" ? (
                  <Check size={14} strokeWidth={2.5} />
                ) : state === "active" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  i + 1
                )}
              </span>
              <span>
                <strong>{title}</strong>
                <small>{detail}</small>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
