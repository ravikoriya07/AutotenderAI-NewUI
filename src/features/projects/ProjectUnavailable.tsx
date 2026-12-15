import type React from "react";
import {
  ArrowLeft,
  CircleAlert,
  FolderSearch,
  LayoutDashboard,
  Loader2,
  RotateCw,
} from "lucide-react";

const buttonBase =
  "flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors sm:w-auto";
const primaryButton = `${buttonBase} bg-neutral-900 text-white hover:bg-neutral-800`;
const secondaryButton = `${buttonBase} border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50`;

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
      className="card flex min-h-[60vh] w-full items-center justify-center px-6 py-12"
    >
      <div className="w-full max-w-md text-center">{children}</div>
    </section>
  );
}

/** Shown at /projects/{id} while the project loads, or when it cannot be shown. */
export function ProjectUnavailable({
  projectId,
  status,
  onRetry,
  onBack,
  onDashboard,
}: {
  projectId: string;
  status: "loading" | "missing" | "error";
  onRetry: () => void;
  onBack: () => void;
  onDashboard: () => void;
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
      <span className="mx-auto grid size-20 place-items-center rounded-full bg-neutral-50">
        <span className="grid size-14 place-items-center rounded-full bg-neutral-100 text-neutral-600">
          <Icon className="size-6" aria-hidden="true" />
        </span>
      </span>

      <h2 className="font-display mb-0 mt-6 text-xl font-bold tracking-tight">
        {missing ? "Project not found" : "Couldn't load this project"}
      </h2>
      <p className="mx-auto mb-0 mt-2 max-w-sm text-sm leading-6 text-neutral-500">
        {missing
          ? "This link doesn't match any of your projects. It may be incomplete or the project may have been removed."
          : "Something went wrong while loading the project. Check your connection and try again."}
      </p>

      <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
        {missing ? (
          <>
            <button type="button" onClick={onBack} className={primaryButton}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to projects
            </button>
            <button
              type="button"
              onClick={onDashboard}
              className={secondaryButton}
            >
              <LayoutDashboard className="size-3.5" aria-hidden="true" />
              Go to dashboard
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onRetry} className={primaryButton}>
              <RotateCw className="size-3.5" aria-hidden="true" />
              Try again
            </button>
            <button type="button" onClick={onBack} className={secondaryButton}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to projects
            </button>
          </>
        )}
      </div>

      {missing && (
        <p className="mx-auto mb-0 mt-6 flex max-w-xs items-center justify-center gap-1.5 text-xs text-neutral-400">
          <span className="shrink-0">Project ID:</span>
          <code
            title={projectId}
            className="min-w-0 select-all truncate font-mono text-neutral-500"
          >
            {projectId}
          </code>
        </p>
      )}
    </Panel>
  );
}
