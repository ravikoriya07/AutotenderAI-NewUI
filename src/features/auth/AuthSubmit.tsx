import { ArrowRight, Loader2 } from "lucide-react";

/** Full-width black primary button of the auth forms. */
export function AuthSubmit({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-3 text-[11px] font-semibold text-white hover:bg-neutral-900"
    >
      {pending ? (
        <>
          <Loader2 className="size-[13px] animate-spin" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        <>
          {label}
          <ArrowRight className="size-[13px]" aria-hidden="true" />
        </>
      )}
    </button>
  );
}
