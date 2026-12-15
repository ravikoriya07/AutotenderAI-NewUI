import { useState } from "react";
import { FileText, Sparkles, Plus } from "lucide-react";

export function DraftsWorkspace({
  artifact,
  setArtifact,
  body,
  setBody,
}: {
  artifact: string;
  setArtifact: (v: string) => void;
  body: string;
  setBody: (v: string) => void;
}) {
  const drafts = [
    ["Delivery methodology", "Quality response", "Updated 8 min ago"],
    ["Social value commitments", "Quality response", "Updated yesterday"],
    ["Executive summary", "Tender document", "Updated 2 days ago"],
    ["Mobilisation plan", "Method statement", "Updated 4 days ago"],
  ];
  const [open, setOpen] = useState(true);
  return (
    <div className="grid min-h-[calc(100vh-128px)] gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="rounded-2xl border border-neutral-200 bg-white p-3">
        <div className="flex items-center justify-between px-2 py-2">
          <div>
            <b className="text-xs">Saved drafts</b>
            <p className="mb-0 mt-1 text-[9px] text-neutral-400">
              Documents saved in this project
            </p>
          </div>
          <button
            disabled
            title="Unavailable in this demo"
            className="grid size-8 place-items-center rounded-lg bg-neutral-900 text-white"
          >
            <Plus className="size-3" />
          </button>
        </div>
        <div className="mt-3 space-y-1">
          {drafts.map((d, i) => (
            <button
              onClick={() => {
                setOpen(true);
                setArtifact(d[0]);
              }}
              key={d[0]}
              className={`w-full rounded-xl border-0 p-3 text-left ${i === 0 ? "bg-neutral-900 text-white" : "bg-transparent hover:bg-neutral-50"}`}
            >
              <div className="flex gap-2">
                <FileText className="mt-0.5 size-4 shrink-0" />
                <div className="min-w-0">
                  <b className="block truncate text-[10px]">{d[0]}</b>
                  <span className="mt-1 block text-[8px] text-neutral-400">
                    {d[1]} · {d[2]}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </aside>
      {open && (
        <article className="relative overflow-hidden rounded-[28px] border border-neutral-200 bg-white shadow-[0_12px_35px_rgba(35,32,28,.06)]">
          <div className="flex items-center justify-between gap-4 border-b border-neutral-100 px-6 py-4">
            <div className="min-w-0">
              <span className="text-[9px] text-neutral-400">
                DRAFT DOCUMENT · AUTOSAVED
              </span>
              <input
                value={artifact}
                onChange={(e) => setArtifact(e.target.value)}
                className="font-display mt-1 block w-full border-0 text-lg font-bold outline-none"
              />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                disabled
                title="Unavailable in this demo"
                className="rounded-lg border border-neutral-200 px-3 py-2 text-[9px] font-semibold"
              >
                Version history
              </button>
              <button
                disabled
                title="Unavailable in this demo"
                className="rounded-lg bg-neutral-900 px-3 py-2 text-[9px] font-semibold text-white"
              >
                Mark ready
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1 border-b border-neutral-100 px-6 py-2">
            <b className="rounded p-2 text-[10px] hover:bg-neutral-100">B</b>
            <i className="rounded p-2 text-[10px] hover:bg-neutral-100">I</i>
            <span className="mx-2 h-4 w-px bg-neutral-200" />
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded px-2 py-1 text-[9px] hover:bg-neutral-100"
            >
              Heading
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="rounded px-2 py-1 text-[9px] hover:bg-neutral-100"
            >
              Bullets
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="ml-auto rounded-lg bg-violet-50 px-2.5 py-1.5 text-[9px] font-semibold text-violet-700"
            >
              <Sparkles className="mr-1 inline size-3" />
              Rewrite
            </button>
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="min-h-[520px] w-full resize-none border-0 p-8 text-[12px] leading-7 text-neutral-700 outline-none"
          />
        </article>
      )}
    </div>
  );
}
