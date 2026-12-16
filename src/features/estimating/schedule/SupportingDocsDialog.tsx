import { useEffect, useRef, useState } from "react";
import { FileText, Search, X } from "lucide-react";
import type { SowFile } from "@/services/sowService";

export function SupportingDocsDialog({
  title,
  files,
  onClose,
}: {
  title: string;
  files: SowFile[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    search.current?.focus();
    return () => node?.close();
  }, []);
  const term = query.trim().toLowerCase();
  const shown = term
    ? files.filter((f) => f.fileName.toLowerCase().includes(term))
    : files;
  const count =
    term && shown.length !== files.length
      ? `${shown.length} of ${files.length}`
      : `${files.length} ${files.length === 1 ? "file" : "files"}`;
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="sow-docs-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const b = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          onClose();
      }}
    >
      <header>
        <h3>
          {title} <span>{files.length}</span>
        </h3>
        <button type="button" aria-label="Close" onClick={onClose}>
          <X size={17} />
        </button>
      </header>
      <label className="sow-docs-search">
        <Search size={15} />
        <input
          ref={search}
          type="search"
          aria-label="Search filename"
          placeholder="Search filename"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <small className="sow-docs-count">{count}</small>
      {shown.length ? (
        <ul>
          {shown.map((f, i) => (
            <li key={i} title={f.fileName}>
              <FileText size={15} />
              <span>{f.fileName}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sow-docs-empty">
          {files.length ? "No matching files" : `No ${title.toLowerCase()}`}
        </p>
      )}
    </dialog>
  );
}
