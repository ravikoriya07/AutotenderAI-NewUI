/**
 * App-wide toasts: `toast.success("Changes saved")`, `toast.error(message)`,
 * `toast.info(text)` for a neutral note. Options: a button
 * (`{ action: { label, onClick } }`) and a longer time (`{ ms }`).
 * Any component may call these; <ToastHost/> in the root layout shows them.
 */
export type ToastKind = "success" | "error" | "info";
export type ToastAction = { label: string; onClick: () => void };
export type ToastOptions = { action?: ToastAction; ms?: number };
export type ToastItem = {
  id: number;
  kind: ToastKind;
  text: string;
  at: number;
} & ToastOptions;

/** How long a toast stays (paused while the pointer is over it). */
export const TOAST_MS: Record<ToastKind, number> = {
  success: 4000,
  error: 6000,
  info: 4000,
};
const MAX_TOASTS = 3;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<(list: ToastItem[]) => void>();
const emit = () => listeners.forEach((fn) => fn(items));

function push(kind: ToastKind, text: string, options: ToastOptions = {}) {
  const at = Date.now();
  // The same message again restarts it instead of stacking a copy.
  const same = items.find((t) => t.kind === kind && t.text === text);
  items = same
    ? items.map((t) => (t === same ? { ...t, ...options, at } : t))
    : [...items, { id: nextId++, kind, text, at, ...options }].slice(
        -MAX_TOASTS,
      );
  emit();
}

export const toast = {
  success: (text: string, options?: ToastOptions) =>
    push("success", text, options),
  error: (text: string, options?: ToastOptions) => push("error", text, options),
  info: (text: string, options?: ToastOptions) => push("info", text, options),
};

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function subscribeToasts(fn: (list: ToastItem[]) => void) {
  listeners.add(fn);
  fn(items);
  return () => {
    listeners.delete(fn);
  };
}
