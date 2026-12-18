/**
 * App-wide toasts: `toast.success("Changes saved")`, `toast.error(message)`.
 * Any component may call these; <ToastHost/> in the root layout shows them.
 */
export type ToastKind = "success" | "error";
export type ToastItem = { id: number; kind: ToastKind; text: string; at: number };

/** How long a toast stays (paused while the pointer is over it). */
export const TOAST_MS: Record<ToastKind, number> = { success: 4000, error: 6000 };
const MAX_TOASTS = 3;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<(list: ToastItem[]) => void>();
const emit = () => listeners.forEach((fn) => fn(items));

function push(kind: ToastKind, text: string) {
  const at = Date.now();
  // The same message again restarts it instead of stacking a copy.
  const same = items.find((t) => t.kind === kind && t.text === text);
  items = same
    ? items.map((t) => (t === same ? { ...t, at } : t))
    : [...items, { id: nextId++, kind, text, at }].slice(-MAX_TOASTS);
  emit();
}

export const toast = {
  success: (text: string) => push("success", text),
  error: (text: string) => push("error", text),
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
