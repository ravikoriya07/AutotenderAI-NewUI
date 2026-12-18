import { motion } from "framer-motion";

/** On/off toggle for settings, in the theme colours (black on light, light on dark). */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Read out by screen readers: what this switch turns on. */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`app-switch relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-neutral-950" : "bg-neutral-200"}`}
    >
      <motion.i
        animate={{ x: checked ? 22 : 3 }}
        className="app-switch-knob absolute left-0 top-1 size-5 rounded-full bg-white shadow"
      />
    </button>
  );
}
