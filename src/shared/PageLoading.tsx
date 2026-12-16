import { Loader2 } from "lucide-react";

/**
 * The loading card shown while a page or module loads. Every loading step uses
 * the same card, so a refresh shows one steady loader instead of bare text.
 */
export function PageLoading({ label }: { label: string }) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="card flex min-h-[60vh] w-full items-center justify-center px-6 py-12"
    >
      <div className="w-full max-w-md text-center">
        <Loader2
          className="mx-auto size-6 animate-spin text-neutral-400"
          aria-hidden="true"
        />
        <p className="mb-0 mt-3 text-sm text-neutral-500">{label}</p>
      </div>
    </section>
  );
}

/** The full-screen spinner shown before the app is ready (session check, app code). */
export function AppLoading({ label }: { label: string }) {
  return (
    <div
      className="flex min-h-screen items-center justify-center"
      role="status"
      aria-label={label}
    >
      <Loader2 className="size-8 animate-spin text-neutral-900" aria-hidden />
    </div>
  );
}
