"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { Media } from "./Media";

export type FeatureItem = {
  id: string;
  href: string;
  title: string;
  titleLang: string;
  short: string;
  shortLang: string;
  meta: string;
  image: string | null;
};

const EASE = [0.16, 1, 0.3, 1] as const;
// Apparent distance from the centre, in card widths, of cards 0–4 steps away.
const RING = [0, 0.72, 1.0, 1.24, 1.44];
// useLayoutEffect warns during SSR; fall back to useEffect there.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Curved "cover flow" of featured projects: the centred card faces the viewer and the
 * others turn inward and recede, like screens on the inside of a ring.
 * It is a native horizontal scroller (swipe on phone/iPad, trackpad, drag, arrows,
 * keyboard), snapping each card to the centre; the 3D look is applied per frame from
 * each card's distance to the centre, so it never fights the browser's scrolling.
 */
export function FeatureCarousel({
  items,
  labels,
}: {
  items: FeatureItem[];
  labels: { view: string; prev: string; next: string; counter: string };
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  // Each card sits in a still "slot": the browser snaps to the slots, and only the
  // card inside is moved in 3D, so the snap points never shift while scrolling.
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const shadeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const frame = useRef(0);
  const anim = useRef(0);
  const start = Math.floor((items.length - 1) / 2);
  const activeRef = useRef(start);
  const drag = useRef({ id: -1, x: 0, left: 0, moved: false, v: 0, t: 0, lastX: 0 });
  // 0 = cards stacked behind the centre one, 1 = ring fully open (animated on first view).
  const spread = useRef(0);
  const [active, setActive] = useState(start);
  const [ready, setReady] = useState(false);
  const reduce = useReducedMotion();

  const layout = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    const open = spread.current;
    let nearest = 0;
    let nearestDist = Infinity;
    const [first, second] = slotRefs.current;
    const slotPx = first && second ? second.offsetLeft - first.offsetLeft : (first?.offsetWidth ?? 1);
    slotRefs.current.forEach((slotEl, i) => {
      const card = cardRefs.current[i];
      if (!slotEl || !card) return;
      const w = slotEl.offsetWidth;
      const d = (slotEl.offsetLeft + w / 2 - center) / w; // distance in card widths
      const a = Math.min(Math.abs(d), 5);
      const s = Math.sign(d);
      if (Math.abs(d) < nearestDist) {
        nearestDist = Math.abs(d);
        nearest = i;
      }
      // Where each card should appear (in card widths from the centre): side cards
      // stack ever tighter, like panels running round the inside of a ring.
      const step = Math.floor(Math.min(a, 4));
      const t = Math.min(a, 4) - step;
      const shown = RING[step] + (RING[Math.min(step + 1, 4)] - RING[step]) * t + Math.max(a - 4, 0) * 0.2;
      const slot = slotPx / w; // laid-out distance between cards, in card widths
      const tx = s * (shown * open - a * slot) * w;
      const rot = reduce ? 0 : -s * Math.min(a * 60, 62) * open;
      const z = -Math.min(a, 3) * w * 0.16;
      const scale = 1 - Math.min(a, 4) * 0.04;
      card.style.transform = `translate3d(${tx}px,0,${z}px) rotateY(${rot}deg) scale(${scale})`;
      slotEl.style.zIndex = String(100 - Math.round(a * 10));
      const fade = Math.max(0, 1 - Math.max(a - 3.6, 0));
      card.style.opacity = String(a < 0.5 ? fade : fade * open);
      const shade = shadeRefs.current[i];
      if (shade) shade.style.opacity = String(Math.min(a * 0.14, 0.45));
    });
    if (nearest !== activeRef.current) {
      activeRef.current = nearest;
      setActive(nearest);
    }
  }, [reduce]);

  const schedule = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(layout);
  }, [layout]);

  const stopGlide = useCallback(() => {
    if (!anim.current) return;
    cancelAnimationFrame(anim.current);
    anim.current = 0;
    if (trackRef.current) trackRef.current.style.scrollSnapType = "";
  }, []);

  /**
   * Glide to a scroll position with a soft ease-in-out, instead of the browser's quick
   * built-in smooth scroll. Snapping is paused while gliding and restored on arrival.
   */
  const glideTo = useCallback(
    (target: number) => {
      const track = trackRef.current;
      if (!track) return;
      stopGlide();
      const max = track.scrollWidth - track.clientWidth;
      const to = Math.max(0, Math.min(max, target));
      const from = track.scrollLeft;
      const dist = to - from;
      if (reduce || Math.abs(dist) < 1) {
        track.scrollLeft = to;
        layout();
        return;
      }
      const duration = Math.min(1150, 700 + Math.abs(dist) * 0.22);
      const t0 = performance.now();
      track.style.scrollSnapType = "none";
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        // easeInOutQuart: a gentle start, a long soft landing
        const e = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
        track.scrollLeft = from + dist * e;
        layout();
        if (t < 1) {
          anim.current = requestAnimationFrame(tick);
        } else {
          anim.current = 0;
          track.style.scrollSnapType = "";
        }
      };
      anim.current = requestAnimationFrame(tick);
    },
    [layout, reduce, stopGlide],
  );

  const targetFor = useCallback((i: number) => {
    const track = trackRef.current;
    const slotEl = slotRefs.current[Math.max(0, Math.min(slotRefs.current.length - 1, i))];
    if (!track || !slotEl) return null;
    return slotEl.offsetLeft + slotEl.offsetWidth / 2 - track.clientWidth / 2;
  }, []);

  const scrollToIndex = useCallback(
    (i: number, instant = false) => {
      const target = targetFor(i);
      if (target === null) return;
      if (instant) {
        stopGlide();
        trackRef.current!.scrollLeft = target;
        layout();
      } else {
        glideTo(target);
      }
    },
    [glideTo, layout, stopGlide, targetFor],
  );

  // Start with the middle card centred, so both sides of the ring are filled.
  useIsoLayoutEffect(() => {
    if (reduce) spread.current = 1;
    scrollToIndex(activeRef.current, true);
    setReady(true);
  }, []);

  // Open the ring the first time it scrolls into view.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    if (reduce) {
      spread.current = 1;
      layout();
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now() + 150;
        const tick = (now: number) => {
          const t = Math.max(0, Math.min(1, (now - t0) / 1400));
          spread.current = 1 - (1 - t) ** 4; // easeOutQuart
          layout();
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );
    io.observe(track);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [layout, reduce]);

  useEffect(() => {
    const onResize = () => scrollToIndex(activeRef.current, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(anim.current);
    };
  }, [scrollToIndex]);

  // Mouse drag with a little momentum (touch and trackpads already scroll natively).
  const onPointerDown = (e: React.PointerEvent) => {
    stopGlide();
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const track = trackRef.current!;
    drag.current = { id: e.pointerId, x: e.clientX, left: track.scrollLeft, moved: false, v: 0, t: e.timeStamp, lastX: e.clientX };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      const track = trackRef.current!;
      track.setPointerCapture(e.pointerId);
      track.style.scrollSnapType = "none";
      track.style.cursor = "grabbing";
    }
    if (!d.moved) return;
    trackRef.current!.scrollLeft = d.left - dx;
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = d.v * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4; // px per ms, smoothed
    d.t = e.timeStamp;
    d.lastX = e.clientX;
  };
  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.moved) return;
    const track = trackRef.current!;
    track.style.cursor = "";
    // Throw: carry on in the drag direction, then settle on the nearest card.
    const projected = track.scrollLeft - d.v * 280 + track.clientWidth / 2;
    let best = activeRef.current;
    let bestDist = Infinity;
    slotRefs.current.forEach((slotEl, i) => {
      if (!slotEl) return;
      const dist = Math.abs(slotEl.offsetLeft + slotEl.offsetWidth / 2 - projected);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    scrollToIndex(best);
    // The click that follows this pointerup must not open a card; clear the flag after it.
    setTimeout(() => {
      d.moved = false;
    }, 0);
  };
  // Wheel and touch take over from a glide in progress.
  const onUserScrollStart = () => stopGlide();

  const onCardClick = (e: React.MouseEvent, i: number) => {
    if (drag.current.moved) {
      e.preventDefault();
      return;
    }
    // A side card first comes to the centre; the centred one opens the project.
    if (i !== activeRef.current) {
      e.preventDefault();
      scrollToIndex(i);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollToIndex(activeRef.current + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollToIndex(activeRef.current - 1);
    }
  };

  const current = items[active];

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={labels.counter}>
      {/* Soft glow under the ring */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[10%] top-[30%] h-[50%] rounded-full opacity-70 blur-3xl"
        style={{ background: "radial-gradient(closest-side, var(--accent-soft), transparent)" }}
      />
      <div
        ref={trackRef}
        onScroll={schedule}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        onDragStart={(e) => e.preventDefault()}
        onWheel={onUserScrollStart}
        onTouchStart={onUserScrollStart}
        className={`relative flex snap-x snap-mandatory gap-6 overflow-x-auto overscroll-x-contain py-10 [perspective:2000px] [scrollbar-width:none] [-webkit-overflow-scrolling:touch] md:cursor-grab [&::-webkit-scrollbar]:hidden ${
          ready ? "opacity-100" : "opacity-0"
        } transition-opacity duration-700 [--card:min(80vw,30rem)] [padding-inline:calc(50%-var(--card)/2)] sm:[--card:min(60vw,34rem)] lg:[--card:min(42vw,44rem)]`}
      >
        {items.map((item, i) => (
          <div
            key={item.id}
            ref={(el) => {
              slotRefs.current[i] = el;
            }}
            className="pointer-events-none relative w-[var(--card)] shrink-0 snap-center [transform-style:preserve-3d]"
          >
            <Link
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              href={item.href}
              draggable={false}
              onClick={(e) => onCardClick(e, i)}
              onFocus={() => i !== activeRef.current && scrollToIndex(i)}
              data-cursor={i === active ? labels.view : undefined}
              aria-label={item.title}
              aria-current={i === active ? "true" : undefined}
              className="group pointer-events-auto relative block aspect-[16/10] w-full overflow-hidden rounded-[20px] border border-line-strong bg-surface shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] will-change-transform [backface-visibility:hidden] focus-visible:outline-offset-4 md:rounded-[24px]"
            >
              <Media
                src={item.image}
                alt=""
                label={item.title}
                sizes="(min-width: 1024px) 42vw, (min-width: 640px) 60vw, 80vw"
                className="transition-transform duration-[1.2s] ease-[var(--ease-out)] group-hover:scale-[1.04]"
              />
              <span
                aria-hidden
                ref={(el) => {
                  shadeRefs.current[i] = el;
                }}
                className="pointer-events-none absolute inset-0 bg-[#050816] opacity-0"
              />
            </Link>
          </div>
        ))}
      </div>

      {/* Caption for the centred project + controls */}
      <div className="container-x mt-6 grid items-start gap-8 md:grid-cols-[1fr_auto]">
        <div className="min-h-[9.5rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {current && (
              <m.div
                key={current.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="flex flex-col gap-3"
              >
                <div className="flex items-baseline gap-4">
                  <span className="font-display text-sm text-accent">
                    {String(active + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
                  </span>
                  {current.meta && <span className="kicker">{current.meta}</span>}
                </div>
                <h3 lang={current.titleLang} className="font-display text-h2 font-light tracking-tight">
                  <Link href={current.href} className="hover:text-accent">
                    {current.title}
                  </Link>
                </h3>
                {current.short && (
                  <p lang={current.shortLang} className="max-w-2xl text-lead text-ink-2">
                    {current.short}
                  </p>
                )}
                <Link href={current.href} className="mt-1 inline-flex w-fit items-center gap-3 font-display text-sm text-ink">
                  <span className="link-underline">{labels.view}</span>
                  <span aria-hidden>→</span>
                </Link>
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {items.length > 1 && (
          <div className="flex items-center gap-5 md:pt-1">
            <div className="flex items-center gap-2" aria-hidden>
              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={-1}
                  onClick={() => scrollToIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    i === active ? "w-6 bg-accent" : "w-1.5 bg-white/25 hover:bg-white/50"
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => scrollToIndex(active - 1)}
                disabled={active === 0}
                aria-label={labels.prev}
                className="grid size-11 place-items-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink hover:bg-white/[0.06] disabled:opacity-30 disabled:hover:border-line-strong disabled:hover:bg-transparent"
              >
                <span aria-hidden>←</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToIndex(active + 1)}
                disabled={active === items.length - 1}
                aria-label={labels.next}
                className="grid size-11 place-items-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink hover:bg-white/[0.06] disabled:opacity-30 disabled:hover:border-line-strong disabled:hover:bg-transparent"
              >
                <span aria-hidden>→</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
