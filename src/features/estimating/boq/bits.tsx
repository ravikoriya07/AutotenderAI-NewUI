import type { ReactNode } from "react";
import type { Status } from "./types";

const BADGE: Record<Status, [string, string]> = {
  auto: ["b-auto", "Auto"],
  needs_review: ["b-review", "Needs review"],
  provisional: ["b-prov", "Provisional"],
  conflict: ["b-conflict", "Conflict"],
  approved: ["b-approved", "Approved"],
  excluded: ["b-excluded", "Excluded"],
};

export function Badge({ status }: { status: Status }) {
  const [cls, label] = BADGE[status];
  return <span className={"boq-badge " + cls}>{label}</span>;
}

/** Confidence as a short bar plus the value. */
export function ConfBar({ c }: { c: number }) {
  const col = c >= 0.85 ? "var(--ok)" : c >= 0.6 ? "#d29a00" : "var(--prov)";
  return (
    <>
      <span className="boq-conf" aria-hidden="true">
        <i style={{ width: Math.round(c * 100) + "%", background: col }} />
      </span>
      <span className="boq-small">{c.toFixed(2)}</span>
    </>
  );
}

/** A text link that acts as a button, by mouse or by Enter / Space. */
export function LinkBtn({
  onClick,
  className,
  children,
}: {
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      role="button"
      tabIndex={0}
      className={className}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {children}
    </a>
  );
}
