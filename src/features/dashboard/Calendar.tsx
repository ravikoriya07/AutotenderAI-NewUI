import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Calendar({
  deadlines,
}: {
  deadlines: { id: string; title: string; date: string }[];
}) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => new Date().getDate());
  const days = Array.from(
    {
      length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
    },
    (_, i) => i + 1,
  );
  const monthName = month.toLocaleDateString("en-GB", { month: "long" });
  const shift = (delta: number) => {
    setMonth(
      (value) => new Date(value.getFullYear(), value.getMonth() + delta, 1),
    );
    setSelected(1);
  };
  const events: Record<
    number,
    {
      id: string;
      title: string;
      type: "Deadline" | "Submission";
      time: string;
    }[]
  > = {};
  for (const item of deadlines) {
    if (!/\b\d{4}\b/.test(item.date)) continue;
    const date = new Date(item.date);
    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== month.getFullYear() ||
      date.getMonth() !== month.getMonth()
    )
      continue;
    (events[date.getDate()] ??= []).push({
      id: item.id,
      title: item.title,
      type: "Deadline",
      time: /\d{1,2}:\d{2}/.test(item.date)
        ? date.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "",
    });
  }
  const selectedEvents = events[selected] ?? [];
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] text-neutral-400">Schedule</span>
          <h3 className="font-display m-0 mt-1 text-base font-bold">
            {monthName} {month.getFullYear()}
          </h3>
        </div>
        <div className="flex gap-1">
          <button
            aria-label="Previous month"
            onClick={() => shift(-1)}
            className="grid size-8 place-items-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            aria-label="Next month"
            onClick={() => shift(1)}
            className="grid size-8 place-items-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-neutral-400">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={d + i}>{d}</span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {Array.from({ length: month.getDay() }, (_, i) => (
          <span key={`blank-${i}`} aria-hidden="true" />
        ))}
        {days.map((d) => (
          <button
            aria-label={`${monthName} ${d}`}
            aria-pressed={selected === d}
            onClick={() => setSelected(d)}
            className={`relative grid aspect-square place-items-center rounded-xl border-0 text-[10px] font-medium transition-colors ${selected === d ? "bg-neutral-900 text-white" : events[d] ? "bg-neutral-100 text-neutral-900" : "bg-white text-neutral-600 hover:bg-neutral-50"}`}
            key={d}
          >
            {d}
            {events[d] && (
              <i
                className={`absolute bottom-1 size-1 rounded-full ${selected === d ? "bg-white" : events[d].some((e) => e.type === "Submission") ? "bg-emerald-500" : "bg-blue-500"}`}
              />
            )}
          </button>
        ))}
      </div>
      <div className="mt-5 border-t border-neutral-100 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <b className="text-xs">
            {selected} {monthName}
          </b>
          <span className="text-[10px] text-neutral-400">
            {selectedEvents.length}{" "}
            {selectedEvents.length === 1 ? "event" : "events"}
          </span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={selected}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="space-y-2"
          >
            {selectedEvents.length ? (
              selectedEvents.map((event) => (
                <div
                  className="flex items-center gap-3 rounded-xl border border-neutral-200 p-3"
                  key={event.id}
                >
                  <i
                    className={`size-2 shrink-0 rounded-full ${event.type === "Submission" ? "bg-emerald-500" : "bg-blue-500"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[11px]">{event.title}</b>
                    <span className="text-[9px] text-neutral-400">
                      {event.type}
                    </span>
                  </div>
                  <time className="text-[10px] font-semibold text-neutral-500">
                    {event.time}
                  </time>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-neutral-50 px-3 py-4 text-center text-[10px] text-neutral-400">
                No events scheduled for this date
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center gap-5 text-[10px] text-neutral-500">
        <span className="flex items-center gap-2">
          <i className="size-2 rounded-full bg-blue-500" />
          Deadline
        </span>
        <span className="flex items-center gap-2">
          <i className="size-2 rounded-full bg-emerald-500" />
          Submission
        </span>
      </div>
    </section>
  );
}
