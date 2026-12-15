import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  X,
} from "lucide-react";
import { AttachTenderFiles, type Tender } from "./TenderIntake";
import { TenderDocuments } from "./TenderDocuments";

export function ProjectDocumentsCard({
  tender,
  onSave,
}: {
  tender: Tender;
  onSave?: (t: Tender) => boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selection, setSelection] = useState<number | null>(null);
  const count = tender.files.length;
  useEffect(() => {
    if (selection === null) return;
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, [selection]);
  return (
    <section
      className="card min-w-0 self-start p-5"
      aria-label="Project documents"
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
          <FolderOpen size={18} />
        </span>
        <h3 className="font-display text-sm font-bold">Project documents</h3>
        <span className="ml-auto rounded-full bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-600">
          {count}
        </span>
      </div>
      {count === 0 && (
        <p className="py-2 text-sm text-neutral-500">No documents attached.</p>
      )}
      {tender.files.slice(0, 3).map((f, index) => {
        const name = f.name.split(/[\\/]/).pop() || f.name;
        const extension = name.includes(".")
          ? name.split(".").pop()!.toUpperCase()
          : "File";
        const sheet = /^(XLSX?|CSV)$/.test(extension);
        const Icon = sheet ? FileSpreadsheet : FileText;
        return (
          <button
            type="button"
            key={index}
            title={f.name}
            onClick={() => setSelection(index)}
            className="group flex w-full min-w-0 items-center gap-3 rounded-lg px-1.5 py-2.5 text-left hover:bg-neutral-50 focus-visible:outline-blue-600"
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-lg ${sheet ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-600"}`}
            >
              <Icon size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-xs font-semibold">
                {name}
              </strong>
              <small className="block text-[11px] text-neutral-500">
                {extension} · {Math.ceil(f.size / 1024).toLocaleString("en-GB")}{" "}
                KB
              </small>
            </span>
            <ChevronRight size={15} className="shrink-0 text-neutral-400" />
          </button>
        );
      })}
      {count > 0 ? (
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-between border-t border-neutral-200 pt-3 text-xs font-semibold text-blue-700"
          onClick={() => setSelection(-1)}
        >
          View all {count} {count === 1 ? "document" : "documents"}{" "}
          <ArrowRight size={15} />
        </button>
      ) : (
        onSave && <AttachTenderFiles tender={tender} onSave={onSave} />
      )}
      {selection !== null && (
        <dialog
          ref={dialog}
          aria-label="Project document library"
          onCancel={() => setSelection(null)}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              const b = e.currentTarget.getBoundingClientRect();
              if (
                e.clientX < b.left ||
                e.clientX > b.right ||
                e.clientY < b.top ||
                e.clientY > b.bottom
              )
                setSelection(null);
            }
          }}
          className="fixed inset-0 m-auto max-h-[85dvh] w-[min(760px,95vw)] overflow-auto rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-xl backdrop:bg-black/35 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold">
                Project documents
              </h3>
              <p className="text-xs text-neutral-500">{tender.title}</p>
            </div>
            <button
              type="button"
              autoFocus
              aria-label="Close documents"
              className="rounded-lg p-2 hover:bg-neutral-100"
              onClick={() => setSelection(null)}
            >
              <X size={18} />
            </button>
          </div>
          {onSave && <AttachTenderFiles tender={tender} onSave={onSave} />}
          <TenderDocuments
            tender={tender}
            initialFileIndex={selection}
            showHeading={false}
          />
        </dialog>
      )}
    </section>
  );
}
