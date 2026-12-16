import { useEffect, useRef, useState } from "react";
import { ChevronDown, Layers } from "lucide-react";
import type { SowSheetOption } from "@/services/sowService";
import type { SowSheets } from "./useSowSheets";

export function SheetPicker({
  sheets,
  onChange,
  onOpen,
}: {
  sheets: SowSheets;
  onChange: (selected: number[]) => void;
  /** Called when the menu opens; the old screen opened Step 1 then. */
  onOpen?: () => void;
}) {
  // Open only for the list it was opened on, so a new file's sheets start closed, as before.
  const [openFor, setOpenFor] = useState<SowSheetOption[] | null>(null);
  const open = openFor !== null && openFor === sheets.sheets;
  const setOpen = (value: boolean) => setOpenFor(value ? sheets.sheets : null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const { loading, loaded, error, sheets: list, selected } = sheets;
  if (!loading && !loaded && !error) return null;
  const names = list
    .filter((s) => selected.includes(s.index))
    .map((s) => s.name);
  const label = loading
    ? "Loading sheets…"
    : !names.length
      ? "Select sheets"
      : names.length <= 2
        ? names.join(", ")
        : names.length + " sheets selected";
  const message =
    error ||
    (loaded && !list.length ? "No sheets were found for this file." : "");
  return (
    <div className="sow-sheet-picker" ref={box}>
      <span>
        <Layers size={14} /> Sheets{" "}
        <b className="sow-required" aria-hidden="true">
          *
        </b>
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        disabled={loading || !list.length}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}
      >
        <span>{label}</span>
        <ChevronDown size={14} />
      </button>
      {open && list.length > 0 && (
        <div className="sow-sheet-menu" role="group" aria-label="Sheets">
          {list.map((sheet) => (
            <label key={sheet.index}>
              <input
                type="checkbox"
                checked={selected.includes(sheet.index)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, sheet.index].sort((a, b) => a - b)
                      : selected.filter((i) => i !== sheet.index),
                  )
                }
              />
              <span title={sheet.name}>{sheet.name}</span>
            </label>
          ))}
        </div>
      )}
      {message && (
        <small role="alert" className="sow-error">
          {message}
        </small>
      )}
    </div>
  );
}
