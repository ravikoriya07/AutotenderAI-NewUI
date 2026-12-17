import type { ReactNode } from "react";

/** A white card with a heading, used by every tab. */
export function BoqCard({
  title,
  children,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={"boq-card" + (className ? " " + className : "")}>
      <h3>{title}</h3>
      {children}
    </div>
  );
}
