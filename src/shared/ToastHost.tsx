"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import {
  dismissToast,
  subscribeToasts,
  TOAST_MS,
  type ToastItem,
} from "./toast";

/** The open modal dialog, if any: everything outside it cannot be clicked. */
function modalHost(): HTMLElement {
  const modals = [...document.querySelectorAll("dialog")].filter((d) =>
    d.matches(":modal"),
  );
  return modals.at(-1) ?? document.body;
}

/**
 * Shows toasts at the bottom centre. The list is a manual popover so it sits
 * in the browser's top layer, above any open <dialog>. While a modal dialog
 * is open the list lives inside it, so its close buttons can be clicked.
 */
export function ToastHost() {
  const [list, setList] = useState<ToastItem[]>([]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => subscribeToasts(setList), []);

  useEffect(() => {
    let frame = 0;
    const pick = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setHost(modalHost()));
    };
    setHost(modalHost());
    // showModal()/close() change "open"; a dialog may also just be removed.
    const watcher = new MutationObserver(pick);
    watcher.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
    };
  }, []);

  // Re-open on every new toast so it stays above a dialog opened after it.
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover || !list.length) return;
    // Its dialog was just removed: move back to the page first.
    if (!el.isConnected) {
      setHost(modalHost());
      return;
    }
    try {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    } catch {
      // A toast must never break the page.
    }
  }, [list, host]);

  if (!host) return null;
  return createPortal(
    <div ref={ref} popover="manual" className="app-toasts">
      <AnimatePresence
        initial={false}
        // Close the layer only after the last toast has faded out.
        onExitComplete={() => {
          const el = ref.current;
          if (el?.matches(":popover-open") && !el.querySelector(".app-toast"))
            try {
              el.hidePopover();
            } catch {
              // Already gone with its dialog.
            }
        }}
      >
        {list.map((t) => (
          <Toast key={t.id} item={t} />
        ))}
      </AnimatePresence>
    </div>,
    host,
  );
}

function Toast({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const ms = item.ms ?? TOAST_MS[item.kind];
  const left = useRef(ms);

  // A repeat of the same message (new `at`) starts the full time again.
  useEffect(() => {
    left.current = ms;
  }, [item.at, ms]);

  useEffect(() => {
    if (paused) return;
    const start = Date.now();
    const timer = window.setTimeout(() => dismissToast(item.id), left.current);
    return () => {
      window.clearTimeout(timer);
      left.current -= Date.now() - start;
    };
  }, [paused, item.id, item.at]);

  const Icon =
    item.kind === "error"
      ? CircleAlert
      : item.kind === "info"
        ? Info
        : CircleCheck;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      role={item.kind === "error" ? "alert" : "status"}
      data-kind={item.kind}
      className="app-toast"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <Icon className="app-toast-icon" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {item.text}
        {item.action && (
          <button
            type="button"
            className="app-toast-action"
            onClick={() => {
              dismissToast(item.id);
              item.action?.onClick();
            }}
          >
            {item.action.label}
          </button>
        )}
      </span>
      <button
        type="button"
        aria-label="Close"
        className="app-toast-close"
        onClick={() => dismissToast(item.id)}
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </motion.div>
  );
}
