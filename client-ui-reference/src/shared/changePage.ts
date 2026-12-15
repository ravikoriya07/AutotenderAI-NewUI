import { flushSync } from "react-dom";

type Direction = "forward" | "back";
let current: ViewTransition | undefined;
let fallback: Animation | undefined;
let request = 0;

export function changePage(
  update: () => void,
  direction: Direction = "forward",
  unchanged = false,
) {
  const version = ++request;
  current?.skipTransition();
  fallback?.cancel();
  const root = document.documentElement;
  if (
    unchanged ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    delete root.dataset.pageMotion;
    update();
    return;
  }
  if (typeof document.startViewTransition !== "function") {
    flushSync(update);
    const offset = direction === "back" ? -12 : 12;
    fallback = document.querySelector<HTMLElement>(".page-surface")?.animate?.(
      [
        { opacity: 0.55, transform: "translateX(" + offset + "px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "cubic-bezier(.2,.75,.25,1)" },
    );
    return;
  }
  root.dataset.pageMotion = direction;
  const transition = document.startViewTransition(() => {
    if (request === version) flushSync(update);
  });
  current = transition;
  void transition.ready.catch(() => {}); // A second navigation can skip the capture.
  void transition.finished.finally(() => {
    if (current === transition) {
      current = undefined;
      delete root.dataset.pageMotion;
    }
  });
}
