import type React from "react";
import { Sparkles } from "lucide-react";

/** Centred card used by the login and register pages, in the client UI style. */
export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-10">
      <div className="mb-[18px] grid size-11 place-items-center rounded-2xl bg-neutral-950 text-white shadow-xl">
        <Sparkles className="size-[18px]" aria-hidden="true" />
      </div>
      <p className="font-display mb-[22px] mt-0 text-[13px] font-bold leading-none text-neutral-500">
        AutoTender AI
      </p>
      <section className="card w-full max-w-[400px] p-7">
        <h1 className="font-display mb-1.5 mt-0 text-2xl font-bold leading-[1.2] text-neutral-900">
          {title}
        </h1>
        <p className="mb-[22px] mt-0 text-[11px] text-neutral-500">
          {subtitle}
        </p>
        {children}
      </section>
      <p className="mb-0 mt-[22px] text-[10px] text-neutral-400">
        © AutoTender AI
      </p>
    </main>
  );
}
