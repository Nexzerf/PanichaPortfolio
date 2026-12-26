"use client";
import Image from "next/image";
import { AnimatePresence, m } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { canOptimizeImage, normalizeImageUrl } from "@/lib/site";

export type ViewerImage = { id: string; url: string; alt: string; width: number | null; height: number | null };
export type ViewerLabels = { view: string; close: string; prev: string; next: string; hint: string };

const MAX_SCALE = 5;
const TAP_SCALE = 2.5;

/**
 * Full-screen picture viewer. Touch: swipe sideways to change picture, down to close, pinch or
 * double-tap to zoom, drag to look around. Mouse: click to zoom, wheel, drag. Keys: ← → Esc.
 * The page itself can't be zoomed, so this is where small text in a screenshot gets read.
 */
export function ImageViewer({
  images,
  index,
  onIndex,
  onClose,
  labels,
}: {
  images: ViewerImage[];
  /** null = closed */
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
  labels: ViewerLabels;
}) {
  // Rendered into <body> so no transformed ancestor can trap the fixed layer. It only ever
  // opens after a click, so there is nothing to render on the server.
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {index !== null && images[index] && (
        <Dialog key="viewer" images={images} index={index} onIndex={onIndex} onClose={onClose} labels={labels} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Dialog({
  images,
  index,
  onIndex,
  onClose,
  labels,
}: {
  images: ViewerImage[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  labels: ViewerLabels;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const many = images.length > 1;
  const img = images[index];

  const go = useCallback(
    (dir: 1 | -1) => {
      if (many) onIndex((index + dir + images.length) % images.length);
    },
    [images.length, index, many, onIndex],
  );

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      back?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab") {
        // Keep focus inside the dialog.
        const stops = [...(rootRef.current?.querySelectorAll("button") ?? [])].filter((b) => b.offsetParent !== null);
        if (!stops.length) return;
        e.preventDefault();
        const at = stops.indexOf(document.activeElement as HTMLButtonElement);
        stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  const round =
    "z-10 grid size-11 place-items-center rounded-full border border-line-strong bg-black/70 text-ink transition-colors hover:border-accent hover:text-accent";

  return (
    <m.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={img.alt}
      className="fixed inset-0 z-[90] bg-[#02040c]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <Stage key={img.id} img={img} onSwipe={go} onClose={onClose} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5">
        <span className="rounded-full bg-black/70 px-3.5 py-2 font-display text-xs tabular-nums text-ink-2">
          {index + 1} / {images.length}
        </span>
        <button ref={closeRef} type="button" onClick={onClose} aria-label={labels.close} className={`pointer-events-auto text-lg ${round}`}>
          ✕
        </button>
      </div>

      {many && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label={labels.prev} className={`absolute left-5 top-1/2 hidden -translate-y-1/2 md:grid ${round}`}>
            ←
          </button>
          <button type="button" onClick={() => go(1)} aria-label={labels.next} className={`absolute right-5 top-1/2 hidden -translate-y-1/2 md:grid ${round}`}>
            →
          </button>
        </>
      )}

      <p className="pointer-events-none absolute inset-x-0 bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-ink-3 md:hidden">
        {labels.hint}
      </p>
    </m.div>
  );
}

type Point = { x: number; y: number };

/** One picture with its own zoom state; mounting a new one (per picture) starts at fit-to-screen. */
function Stage({ img, onSwipe, onClose }: { img: ViewerImage; onSwipe: (dir: 1 | -1) => void; onClose: () => void }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const picRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const view = useRef({ s: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, Point>());
  const g = useRef({ start: { x: 0, y: 0 }, view: { s: 1, x: 0, y: 0 }, dist: 0, moved: false, pinched: false });
  const lastTap = useRef({ t: 0, x: 0, y: 0 });

  const paint = useCallback((smooth: boolean) => {
    const el = picRef.current;
    if (!el) return;
    const { s, x, y } = view.current;
    el.style.transition = smooth ? "transform 0.32s cubic-bezier(0.16, 1, 0.3, 1)" : "none";
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    if (stageRef.current) stageRef.current.style.cursor = s > 1 ? "grab" : "zoom-in";
  }, []);

  /** Stops the picture being dragged past its own edges. */
  const clamp = useCallback(() => {
    const stage = stageRef.current;
    const el = picRef.current;
    if (!stage || !el) return;
    const v = view.current;
    const maxX = Math.max(0, (el.offsetWidth * v.s - stage.clientWidth) / 2);
    const maxY = Math.max(0, (el.offsetHeight * v.s - stage.clientHeight) / 2);
    v.x = Math.min(maxX, Math.max(-maxX, v.x));
    v.y = Math.min(maxY, Math.max(-maxY, v.y));
  }, []);

  /** Zooms while keeping the picture point under (cx, cy) where it is. */
  const zoomTo = useCallback((s: number, cx: number, cy: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const v = view.current;
    const next = Math.min(MAX_SCALE, Math.max(1, s));
    const r = stage.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2);
    const py = cy - (r.top + r.height / 2);
    const k = next / v.s;
    view.current = { s: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    // React's wheel listener is passive, so it can't stop the browser zooming the page.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo(view.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
      clamp();
      paint(false);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [clamp, paint, zoomTo]);

  /** (Re)starts the gesture from the fingers now on screen. */
  const begin = () => {
    const pts = [...pointers.current.values()];
    const a = pts[0];
    const b = pts[1];
    g.current.view = { ...view.current };
    g.current.start = b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : { ...a };
    g.current.dist = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pointers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      g.current.moved = false;
      g.current.pinched = false;
    } else {
      g.current.pinched = true;
    }
    begin();
  };

  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { start, view: v0, dist } = g.current;
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      view.current = { ...v0 };
      zoomTo((v0.s * Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)) / Math.max(1, dist), start.x, start.y);
      view.current.x += mid.x - start.x;
      view.current.y += mid.y - start.y;
      clamp();
      paint(false);
      return;
    }
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!g.current.moved && Math.hypot(dx, dy) < 8) return;
    g.current.moved = true;
    if (v0.s > 1) {
      view.current = { s: v0.s, x: v0.x + dx, y: v0.y + dy };
      clamp();
    } else if (!g.current.pinched) {
      // Not zoomed: the picture follows the finger along the main direction.
      const sideways = Math.abs(dx) > Math.abs(dy);
      view.current = { s: 1, x: sideways ? dx : 0, y: sideways ? 0 : Math.max(0, dy) };
    }
    paint(false);
  };

  const onUp = (e: React.PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (pointers.current.size > 0) {
      begin(); // one finger of a pinch lifted: carry on panning with the other
      return;
    }
    const { moved, pinched, start } = g.current;
    const cancelled = e.type === "pointercancel";
    if (view.current.s > 1.02) {
      if (!moved && !pinched && !cancelled) tap(e);
      return;
    }
    const { x, y } = view.current;
    view.current = { s: 1, x: 0, y: 0 };
    if (!cancelled && !pinched) {
      if (!moved) return tap(e);
      if (Math.abs(x) > 60) return void (paint(true), onSwipe(x < 0 ? 1 : -1));
      if (y > 110 && e.clientY > start.y) return onClose();
    }
    paint(true);
  };

  const tap = (e: React.PointerEvent) => {
    const r = picRef.current?.getBoundingClientRect();
    const onPicture = r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (e.pointerType === "mouse") {
      if (!onPicture) return onClose();
    } else {
      const p = lastTap.current;
      const double = e.timeStamp - p.t < 320 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 40;
      lastTap.current = { t: double ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
      if (!double) return;
    }
    if (view.current.s > 1.02) view.current = { s: 1, x: 0, y: 0 };
    else {
      zoomTo(TAP_SCALE, e.clientX, e.clientY);
      clamp();
    }
    paint(true);
  };

  const url = normalizeImageUrl(img.url);
  return (
    <div
      ref={stageRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDragStart={(e) => e.preventDefault()}
      className="absolute inset-0 grid cursor-zoom-in touch-none select-none place-items-center overflow-hidden"
    >
      {!loaded && <span aria-hidden className="absolute size-9 animate-spin rounded-full border-2 border-white/15 border-t-accent" />}
      <div ref={picRef} className={`transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}>
        <Image
          src={url}
          alt={img.alt}
          width={img.width && img.height ? img.width : 1600}
          height={img.width && img.height ? img.height : 1000}
          // Asks for more pixels than fit the screen, so zooming in stays sharp.
          sizes="(min-width: 1024px) 150vw, 250vw"
          loading="eager"
          draggable={false}
          unoptimized={!canOptimizeImage(url)}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className="block h-auto max-h-[calc(100dvh-8.5rem)] w-auto max-w-[100vw] md:max-w-[calc(100vw-10rem)]"
        />
      </div>
    </div>
  );
}
