"use client";

import type React from "react";
import { useId, useState } from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff } from "lucide-react";

type AuthFieldProps = Omit<React.ComponentProps<"input">, "className"> & {
  label: string;
  error?: string;
};

/** Labelled input with inline validation message and, for passwords, a show/hide toggle. */
export function AuthField({ label, error, type, ...input }: AuthFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  return (
    <div className="mb-3.5">
      <label
        htmlFor={id}
        className="block text-[10px] font-semibold text-neutral-600"
      >
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          type={password && visible ? "text" : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + "-error" : undefined}
          className={`block w-full rounded-xl border p-3 text-[11px] font-normal text-neutral-900 outline-none placeholder:text-neutral-400 ${password ? "pr-10" : ""} ${error ? "border-rose-200 bg-rose-50" : "border-neutral-200 bg-white focus:border-blue-500"}`}
          {...input}
        />
        {password && (
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
          >
            {visible ? (
              <EyeOff className="size-[15px]" aria-hidden="true" />
            ) : (
              <Eye className="size-[15px]" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && (
        <span
          id={id + "-error"}
          role="alert"
          className="mt-1.5 block text-[10px] font-medium text-rose-700"
        >
          {error}
        </span>
      )}
    </div>
  );
}

/** Form-level message box: server errors in rose, confirmations in emerald. */
export function AuthNotice({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  const Icon = tone === "error" ? CircleAlert : CircleCheck;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`mb-4 flex items-start gap-2 rounded-xl px-3 py-2.5 text-[11px] font-medium ${tone === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}
    >
      <Icon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
