import { useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

type Project = { id: string; title: string; client: string };
type Props = {
  rows: Project[];
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
};

export function ProjectPicker({ rows, value, disabled, onChange }: Props) {
  const uid = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const selected = rows.find((row) => row.id === value);
  const term = query.trim().toLowerCase();
  const matches = rows.filter((row) =>
    (row.title + " " + row.client).toLowerCase().includes(term),
  );
  const index = Math.max(
    0,
    matches.findIndex((row) => row.id === active),
  );
  const current = matches[index];
  const optionId = (id: string) => uid + "-option-" + id;

  function choose(id: string) {
    if (id !== value) onChange(id);
    panel.current?.hidePopover();
    trigger.current?.focus();
  }

  function position() {
    const menu = panel.current;
    const button = trigger.current;
    if (!button || !menu) return;
    const rect = button.getBoundingClientRect();
    const width = Math.min(
      Math.max(rect.width, 328),
      document.documentElement.clientWidth - 20,
    );
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const showAbove = below < 230 && above > below;
    menu.style.width = width + "px";
    menu.style.left =
      Math.max(
        10,
        Math.min(rect.left, document.documentElement.clientWidth - width - 10),
      ) + "px";
    menu.style.maxHeight =
      Math.min(350, Math.max(80, showAbove ? above : below)) + "px";
    menu.style.top = showAbove ? "auto" : rect.bottom + 7 + "px";
    menu.style.bottom = showAbove
      ? window.innerHeight - rect.top + 7 + "px"
      : "auto";
  }

  useLayoutEffect(() => {
    if (!open) return;
    position();
    search.current?.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open && current)
      document
        .getElementById(uid + "-option-" + current.id)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, current?.id, uid]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="ta-project ta-picker-trigger"
        disabled={disabled}
        title={selected?.title}
        aria-label={"Project: " + (selected?.title || "Choose project")}
        aria-haspopup="dialog"
        aria-expanded={open}
        popoverTarget={uid}
        onClick={() => {
          position();
          setQuery("");
          setActive(value);
        }}
      >
        <span>{selected?.title || "Choose project"}</span>
        <ChevronDown size={14} className="ta-caret" />
      </button>
      <div
        id={uid}
        ref={panel}
        popover="auto"
        className="ta-project-menu"
        role="dialog"
        aria-label="Choose project"
        onToggle={(e) => setOpen(e.newState === "open")}
        onBlur={(e) => {
          if (
            e.relatedTarget &&
            !e.currentTarget.contains(e.relatedTarget) &&
            e.relatedTarget !== trigger.current
          )
            panel.current?.hidePopover();
        }}
      >
        <label className="ta-project-search">
          <Search size={17} />
          <input
            ref={search}
            role="combobox"
            aria-label="Search projects"
            placeholder="Search projects…"
            autoComplete="off"
            aria-expanded={open}
            aria-controls={uid + "-list"}
            aria-autocomplete="list"
            aria-activedescendant={current ? optionId(current.id) : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive("");
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = index + (e.key === "ArrowDown" ? 1 : -1);
                setActive(
                  matches[Math.max(0, Math.min(next, matches.length - 1))]
                    ?.id ?? "",
                );
              } else if (e.key === "Enter" && current) {
                e.preventDefault();
                choose(current.id);
              } else if (e.key === "Escape") {
                e.preventDefault();
                panel.current?.hidePopover();
                trigger.current?.focus();
              }
            }}
          />
        </label>
        <div
          className="ta-project-list"
          role="listbox"
          id={uid + "-list"}
          aria-label="Projects"
        >
          {matches.map((row) => (
            <div
              role="option"
              key={row.id}
              id={optionId(row.id)}
              aria-selected={row.id === value}
              className="ta-project-option"
              data-active={row.id === current?.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(row.id)}
            >
              <span className="ta-project-details">
                <strong>{row.title}</strong>
                {row.client && <small>{row.client}</small>}
              </span>
              {row.id === value && <Check size={16} aria-hidden="true" />}
            </div>
          ))}
        </div>
        {!matches.length && (
          <p className="ta-project-empty" role="status">
            No matching projects
          </p>
        )}
        {selected && (
          <button
            type="button"
            className="ta-clear-project"
            onClick={() => choose("")}
          >
            Clear selection
          </button>
        )}
      </div>
    </>
  );
}
