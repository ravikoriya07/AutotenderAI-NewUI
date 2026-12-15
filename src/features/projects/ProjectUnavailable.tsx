import {
  ArrowLeft,
  CircleAlert,
  FolderSearch,
  Loader2,
  RotateCw,
} from "lucide-react";

const primaryButton =
  "flex h-10 items-center gap-2 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-neutral-800";
const secondaryButton =
  "flex h-10 items-center gap-2 rounded-xl border border-neutral-200 px-4 text-sm font-semibold hover:bg-neutral-50";

/** Shown at /projects/{id} while the project loads, or when it cannot be shown. */
export function ProjectUnavailable({
  projectId,
  status,
  onRetry,
  onBack,
}: {
  projectId: string;
  status: "loading" | "missing" | "error";
  onRetry: () => void;
  onBack: () => void;
}) {
  if (status === "loading")
    return (
      <section
        role="status"
        className="card flex min-h-[60vh] w-full flex-col items-center justify-center px-6 py-12 text-center"
      >
        <Loader2
          className="size-6 animate-spin text-neutral-400"
          aria-hidden="true"
        />
        <p className="mb-0 mt-3 text-sm text-neutral-500">Loading project…</p>
      </section>
    );

  const missing = status === "missing";
  const Icon = missing ? FolderSearch : CircleAlert;
  return (
    <section
      role="alert"
      className="card flex min-h-[60vh] w-full flex-col items-center justify-center px-6 py-12 text-center"
    >
      <span className="grid size-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-700">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="font-display mb-0 mt-4 text-lg font-bold">
        {missing ? "Project not found" : "Couldn't load this project"}
      </h2>
      <p className="mb-0 mt-2 max-w-sm text-sm text-neutral-500">
        {missing
          ? "The link may be incomplete, or the project may have been removed or not shared with you."
          : "Something went wrong while loading the project. Check your connection and try again."}
      </p>
      {missing && (
        <p className="mb-0 mt-3 break-all text-[11px] text-neutral-400">
          Project ID: {projectId}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {!missing && (
          <button type="button" onClick={onRetry} className={primaryButton}>
            <RotateCw className="size-4" aria-hidden="true" />
            Try again
          </button>
        )}
        <button
          type="button"
          onClick={onBack}
          className={missing ? primaryButton : secondaryButton}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to projects
        </button>
      </div>
    </section>
  );
}
