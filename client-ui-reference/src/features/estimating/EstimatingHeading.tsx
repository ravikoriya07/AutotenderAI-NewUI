import type { ReactNode } from "react";
import { ArrowLeft, ChevronRight, Folder } from "lucide-react";
import "./estimating-heading.css";

export function EstimatingHeading({
  project,
  title,
  back,
  actions,
}: {
  project: string;
  title: string;
  back: () => void;
  actions?: ReactNode;
}) {
  return (
    <header className="est-heading">
      <nav aria-label="Project navigation">
        <button onClick={back}>
          <ArrowLeft size={14} /> Estimating
        </button>
        <ChevronRight size={13} />
        <span title={project}>
          <Folder size={13} />
          {project}
        </span>
      </nav>
      <div className="est-banner">
        <div className="est-banner-copy">
          <h2>{title}</h2>
          {actions && <div className="est-banner-actions">{actions}</div>}
        </div>
        <div className="est-sheet-art" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
    </header>
  );
}
