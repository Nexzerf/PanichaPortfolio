"use client";
import { useEffect } from "react";

const COPYABLE = "input, textarea, [data-copyable]";

/**
 * Public pages only: no pinch/double-tap page zoom and no copying of text (styles live under
 * `html.guarded` in globals.css). Form fields and anything marked `data-copyable` still work.
 * This deters casual copying; it cannot stop someone reading the page source.
 */
export function PageGuard() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("guarded");

    const block = (e: Event) => {
      const node = e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement;
      const selected = window.getSelection()?.anchorNode?.parentElement;
      if (node?.closest(COPYABLE) || selected?.closest(COPYABLE)) return;
      e.preventDefault();
    };
    // iOS Safari ignores user-scalable=no, but honours a cancelled gesture.
    const noGesture = (e: Event) => e.preventDefault();

    document.addEventListener("copy", block);
    document.addEventListener("cut", block);
    document.addEventListener("gesturestart", noGesture, { passive: false });
    return () => {
      root.classList.remove("guarded");
      document.removeEventListener("copy", block);
      document.removeEventListener("cut", block);
      document.removeEventListener("gesturestart", noGesture);
    };
  }, []);
  return null;
}
