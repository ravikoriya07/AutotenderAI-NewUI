import {
  Building2,
  CircleDot,
  DoorOpen,
  Hand,
  LayoutGrid,
  LayoutTemplate,
  MousePointer2,
  PanelsTopLeft,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

/** The live app's canvas tools (`CadAnalyzerTool`). */
export type TakeoffTool =
  | "pointer"
  | "hand"
  | "autoCount"
  | "textSearch"
  | "floorArea"
  | "facade"
  | "doorFinder"
  | "wallFinder"
  | "roomFinder";

type ToolDef = { id: TakeoffTool; label: string; icon: LucideIcon };

const navigationTools: ToolDef[] = [
  { id: "pointer", label: "Select", icon: MousePointer2 },
  { id: "hand", label: "Pan", icon: Hand },
];
const analysisTools: ToolDef[] = [
  { id: "autoCount", label: "Auto Count", icon: CircleDot },
  { id: "textSearch", label: "Search Text", icon: Type },
  { id: "floorArea", label: "Floor Area", icon: LayoutGrid },
  { id: "facade", label: "Facade", icon: Building2 },
  { id: "doorFinder", label: "Doors", icon: DoorOpen },
  { id: "wallFinder", label: "Walls", icon: PanelsTopLeft },
  { id: "roomFinder", label: "Rooms", icon: LayoutTemplate },
];

/** Bottom tool bar: navigation tools, a divider, then the AI analysis tools. */
export function TakeoffToolbar({
  tool,
  onTool,
  extra,
}: {
  tool: TakeoffTool;
  onTool: (tool: TakeoffTool) => void;
  /** The active tool's own action (e.g. Add Missing Count), after a divider. */
  extra?: ReactNode;
}) {
  const button = ({ id, label, icon: Icon }: ToolDef) => (
    <button
      key={id}
      type="button"
      aria-pressed={tool === id}
      aria-label={label}
      title={label}
      onClick={() => onTool(id)}
    >
      <Icon size={16} />
      {label}
    </button>
  );
  return (
    <div className="to-tools" role="toolbar" aria-label="Canvas tools">
      <div role="group" aria-label="Navigation tools">
        {navigationTools.map(button)}
      </div>
      <span className="to-tools-divider" aria-hidden />
      <div role="group" aria-label="AI analysis tools">
        {analysisTools.map(button)}
      </div>
      {extra && (
        <>
          <span className="to-tools-divider" aria-hidden />
          <div className="to-tool-extra">{extra}</div>
        </>
      )}
    </div>
  );
}
