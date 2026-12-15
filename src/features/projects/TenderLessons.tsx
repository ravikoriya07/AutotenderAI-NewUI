import { useRoleAccess } from "../settings/roleAccess";
import { Lightbulb, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { projectRows } from "./projectData";

export const lossReasons = [
  "Price",
  "Technical quality",
  "Social value",
  "Compliance",
  "Delivery programme",
  "Other",
] as const;
export type LossReason = (typeof lossReasons)[number];
export type LessonContext = {
  id?: string;
  title: string;
  scope: string;
  client: string;
};

const destinations = {
  Estimating: "estimate",
  "Bid Writing": "editBids",
  "Bid Administration": "viewSummary",
} as const;
type LessonSection = keyof typeof destinations;
const routes: Record<LossReason, LessonSection> = {
  Price: "Estimating",
  "Technical quality": "Bid Writing",
  "Social value": "Bid Writing",
  Compliance: "Bid Administration",
  "Delivery programme": "Estimating",
  Other: "Bid Administration",
};

const suggestions: Record<LossReason, string> = {
  Price:
    "Review rate build-ups, supplier quotes and allowances before finalising the estimate.",
  "Technical quality":
    "Map the response to the scored criteria and verify the supporting evidence.",
  "Social value":
    "Check that commitments are measurable, costed and supported by named owners.",
  Compliance:
    "Check mandatory evidence, forms and submission requirements against the tender pack.",
  "Delivery programme":
    "Recheck sequencing, resources and contingency against the client's milestones.",
  Other:
    "Review the previous feedback and identify a check that applies to this tender.",
};
const stopWords = new Set([
  "about",
  "across",
  "after",
  "company",
  "construction",
  "other",
  "project",
  "tender",
  "their",
  "these",
  "through",
  "works",
  "with",
]);
const keywords = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter(
      (word) => !stopWords.has(word),
    ),
  );

export function TenderLessons({
  id,
  title,
  scope,
  client,
  section,
}: LessonContext & { section?: LessonSection }) {
  const { can } = useRoleAccess();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const panelId = useId();
  const reducedMotion = useReducedMotion();
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    sheet.current?.focus({ preventScroll: true });
  }, [open]);
  const terms = keywords(`${title} ${scope}`);
  const clientKey = client.trim().toLowerCase();
  const lessons = projectRows()
    .flatMap((item, index) => {
      if (
        item.id === id ||
        item.status !== "Completed" ||
        item.outcome !== "Lost" ||
        !item.lossFeedback
      )
        return [];
      const destination =
        routes[item.lossFeedback.reason] ?? "Bid Administration";
      if (
        (section && destination !== section) ||
        !can(destinations[destination])
      )
        return [];
      const overlap = [...keywords(`${item.title} ${item.scope}`)].filter(
        (word) => terms.has(word),
      ).length;
      const sameClient =
        !!clientKey && clientKey === item.client.trim().toLowerCase();
      return [
        {
          item,
          destination,
          feedback: item.lossFeedback,
          score: overlap + (sameClient ? 5 : 0),
          index,
        },
      ];
    })
    .sort((a, b) => b.score - a.score || b.index - a.index);
  if (!lessons.length) return null;
  const sections = Object.keys(destinations) as LessonSection[];
  const visible = sections.flatMap((destination) => {
    const inSection = lessons.filter(
      (lesson) => lesson.destination === destination,
    );
    const related = inSection.filter((lesson) => lesson.score > 0);
    return (related.length ? related : inSection).slice(0, 3);
  });

  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 shadow-sm transition-colors hover:border-accent hover:bg-blue-50"
      >
        <Lightbulb aria-hidden="true" className="size-4 text-blue-700" />
        AI suggests
        <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">
          {visible.length}
        </span>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.section
              ref={sheet}
              id={panelId}
              tabIndex={-1}
              aria-label="AI suggestions"
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  close();
                }
              }}
              initial={
                reducedMotion ? false : { y: 24, opacity: 0, scale: 0.98 }
              }
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : { y: 24, opacity: 0, scale: 0.98 }
              }
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 410, damping: 35 }
              }
              className="fixed inset-x-4 bottom-[7.5rem] z-[60] max-h-[min(65dvh,32rem)] origin-bottom-right overflow-auto rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-xl outline-none sm:inset-x-auto sm:bottom-[4.5rem] sm:right-6 sm:w-[min(31rem,calc(100vw-3rem))]"
            >
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display m-0 text-lg font-bold">
                    AI suggestions
                  </h2>
                  <p className="text-xs text-neutral-500">
                    {visible.length}{" "}
                    {visible.length === 1 ? "suggestion" : "suggestions"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close AI suggestions"
                  onClick={close}
                  className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-neutral-100"
                >
                  <X size={17} />
                </button>
              </header>
              <p className="mt-2 text-xs text-neutral-600">
                Rules-based suggestions from feedback on completed tenders.
              </p>
              <ul className="mt-3 space-y-2">
                {visible.map(({ item, feedback, destination, score }) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-neutral-200 bg-white p-3 text-sm"
                  >
                    <div className="mb-1 flex flex-wrap gap-2 text-[10px] font-semibold text-blue-700">
                      <span>{destination}</span>
                      <span className="text-neutral-500">
                        {score > 0 ? "Related tender" : "General review"}
                      </span>
                    </div>
                    <b className="break-words">
                      {item.title} · {feedback.reason}
                    </b>
                    {feedback.notes && (
                      <p className="my-1 whitespace-pre-wrap break-words text-xs text-neutral-600">
                        {feedback.notes}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-neutral-700">
                      {suggestions[feedback.reason] ?? suggestions.Other}
                    </p>
                  </li>
                ))}
              </ul>
            </motion.section>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
