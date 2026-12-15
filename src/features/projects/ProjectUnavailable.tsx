import type React from "react";
import {
  ArrowLeft,
  CircleAlert,
  FolderSearch,
  Link2,
  Loader2,
  RotateCw,
  UserRoundCheck,
} from "lucide-react";

const primaryButton =
  "flex h-10 items-center gap-2 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-neutral-800";
const secondaryButton =
  "flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold hover:bg-neutral-50";

function Panel({
  role,
  children,
}: {
  role: "status" | "alert";
  children: React.ReactNode;
}) {
  return (
    <section
      role={role}
      className="card flex min-h-[60vh] w-full items-center justify-center p-6"
    >
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-neutral-50 px-6 py-8 text-center sm:px-10">
        {children}
      </div>
    </section>
  );
}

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
      <Panel role="status">
        <Loader2
          className="mx-auto size-6 animate-spin text-neutral-400"
          aria-hidden="true"
        />
        <p className="mb-0 mt-3 text-sm text-neutral-500">Loading project…</p>
      </Panel>
    );

  const missing = status === "missing";
  const Icon = missing ? FolderSearch : CircleAlert;
  return (
    <Panel role="alert">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-neutral-200 bg-white text-neutral-700 shadow-sm">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="font-display mb-0 mt-4 text-lg font-bold">
        {missing ? "Project not found" : "Couldn't load this project"}
      </h2>
      <p className="mx-auto mb-0 mt-2 max-w-sm text-sm text-neutral-500">
        {missing
          ? "We couldn't open this project from the link."
          : "Something went wrong while loading the project. Check your connection and try again."}
      </p>

      {missing && (
        <>
          <ul className="mx-auto mb-0 mt-5 max-w-sm space-y-2 p-0 text-left text-[13px] text-neutral-600">
            <li className="flex items-start gap-2.5">
              <Link2
                className="mt-0.5 size-4 shrink-0 text-neutral-400"
                aria-hidden="true"
              />
              Check that the whole link was copied.
            </li>
            <li className="flex items-start gap-2.5">
              <UserRoundCheck
                className="mt-0.5 size-4 shrink-0 text-neutral-400"
                aria-hidden="true"
              />
              The project may have been removed, or it isn't shared with you.
            </li>
          </ul>
          <p className="mb-0 mt-5 text-[11px] text-neutral-400">
            Project ID{" "}
            <code className="select-all break-all rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 text-neutral-600">
              {projectId}
            </code>
          </p>
        </>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-2 border-t border-neutral-200 pt-6">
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
    </Panel>
  );
}
