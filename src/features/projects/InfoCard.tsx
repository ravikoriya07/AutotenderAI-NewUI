import type React from "react";

export function InfoCard({
  label,
  value,
  icon: Icon,
  secondary,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  secondary?: { label: string; value: string };
}) {
  return (
    <div className="rounded-xl border border-neutral-200 p-4">
      <Icon className="mb-3 size-4 text-neutral-500" />
      <span className="block text-[10px] text-neutral-400">{label}</span>
      <b className="mt-1 block break-words text-sm">{value}</b>
      {secondary && (
        <div className="mt-2 border-t border-neutral-100 pt-2">
          <span className="block text-[10px] text-neutral-400">
            {secondary.label}
          </span>
          <b className="mt-1 block break-words text-sm">{secondary.value}</b>
        </div>
      )}
    </div>
  );
}
