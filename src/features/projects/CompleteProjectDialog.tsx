import { useEffect, useRef, useState } from "react";
import { Check, Paperclip, X } from "lucide-react";
import { lossReasons, type LossReason } from "./TenderLessons";
import type { ProjectResult } from "./projectData";
import type { OutcomeAttachment } from "./TenderIntake";
import { useRoleAccess } from "../settings/roleAccess";

export function CompleteProjectDialog({
  title,
  existing,
  onClose,
  onSave,
}: {
  title: string;
  existing?: ProjectResult;
  onClose: () => void;
  onSave: (result: ProjectResult) => boolean;
}) {
  const { can } = useRoleAccess();
  const fileInput = useRef<HTMLInputElement>(null);
  const [attachment, setAttachment] = useState(existing?.outcomeAttachment);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [outcome, setOutcome] = useState(existing?.outcome);
  const [reason, setReason] = useState<LossReason | "">(
    existing?.lossFeedback?.reason ?? "",
  );
  const [notes, setNotes] = useState(
    existing?.lossFeedback?.notes ?? existing?.outcomeNotes ?? "",
  );
  const [error, setError] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);
  const input =
    "mt-1 block w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm";

  return (
    <dialog
      ref={dialog}
      aria-labelledby="project-completion-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] overflow-auto rounded-3xl border border-neutral-200 bg-white text-neutral-900 shadow-xl backdrop:bg-neutral-950/45"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!outcome || reading) return;
          const lossFeedback =
            outcome === "Lost" && (reason || notes.trim())
              ? { reason: reason || ("Other" as const), notes: notes.trim() }
              : undefined;
          if (
            onSave({
              outcome,
              lossFeedback,
              outcomeNotes:
                outcome === "Won" ? notes.trim() || undefined : undefined,
              outcomeAttachment: attachment,
            })
          )
            onClose();
          else setError(true);
        }}
      >
        <header className="flex items-start justify-between gap-3 border-b border-neutral-200 p-5">
          <div className="min-w-0">
            <h2
              id="project-completion-title"
              className="font-display text-lg font-bold"
            >
              Tender outcome
            </h2>
            <p className="break-words text-sm text-neutral-500">{title}</p>
          </div>
          <button
            type="button"
            aria-label="Close outcome"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-neutral-100"
          >
            <X size={16} />
          </button>
        </header>
        <div className="space-y-4 p-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">
              How did the tender end?
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {(["Won", "Lost"] as const).map((value) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${outcome === value ? "border-accent bg-blue-50" : "border-neutral-200"}`}
                >
                  <input
                    type="radio"
                    name="outcome"
                    value={value}
                    required
                    checked={outcome === value}
                    className="accent-accent"
                    onChange={() => {
                      setOutcome(value);
                      setError(false);
                    }}
                  />
                  {value}
                </label>
              ))}
            </div>
          </fieldset>
          {outcome === "Lost" && (
            <label className="block text-sm font-semibold">
              Main reason{" "}
              <span className="text-xs font-normal text-neutral-500">
                (optional)
              </span>
              <select
                value={reason}
                className={input}
                onChange={(event) =>
                  setReason(
                    lossReasons.find(
                      (value) => value === event.currentTarget.value,
                    ) ?? "",
                  )
                }
              >
                <option value="">Select a reason</option>
                {lossReasons.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          )}
          {outcome && (
            <label className="block text-sm font-semibold">
              {outcome === "Lost"
                ? "Client feedback or lessons learned"
                : "Outcome notes (optional)"}
              <textarea
                rows={3}
                maxLength={3000}
                value={notes}
                className={input}
                onChange={(event) => setNotes(event.currentTarget.value)}
              />
            </label>
          )}
          {can("manageDocuments") && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Outcome attachment</h3>
              <input
                ref={fileInput}
                type="file"
                hidden
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (!file) return;
                  if (file.size > 1024 * 1024) {
                    setFileError("Choose a file up to 1 MB.");
                    return;
                  }
                  setFileError("");
                  setReading(true);
                  const reader = new FileReader();
                  reader.onload = () => {
                    const data =
                      typeof reader.result === "string" ? reader.result : "";
                    const result: OutcomeAttachment = {
                      name: file.name,
                      base64: data.slice(data.indexOf(",") + 1),
                    };
                    setAttachment(result);
                    setReading(false);
                  };
                  reader.onerror = () => {
                    setFileError("Could not read this file.");
                    setReading(false);
                  };
                  reader.readAsDataURL(file);
                }}
              />
              {attachment && (
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-neutral-200 p-2 text-xs">
                  <span className="min-w-0 flex-1 break-all">
                    {attachment.name}
                  </span>
                  <button
                    type="button"
                    disabled={reading}
                    onClick={() => setAttachment(undefined)}
                    className="p-1 font-semibold text-rose-700"
                  >
                    Remove attachment
                  </button>
                </div>
              )}
              <button
                type="button"
                disabled={reading}
                onClick={() => fileInput.current?.click()}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200 px-3 text-xs font-semibold hover:bg-neutral-50"
              >
                <Paperclip size={15} aria-hidden="true" />
                {reading
                  ? "Reading file…"
                  : attachment
                    ? "Replace attachment"
                    : "Add attachment"}
              </button>
              <span className="ml-2 text-xs text-neutral-500">Up to 1 MB</span>
              {fileError && (
                <p role="alert" className="mt-2 text-xs text-rose-700">
                  {fileError}
                </p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              Could not save the outcome. Try again.
            </p>
          )}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!outcome || reading}
            className="flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
          >
            <Check size={15} /> Save outcome
          </button>
        </footer>
      </form>
    </dialog>
  );
}
