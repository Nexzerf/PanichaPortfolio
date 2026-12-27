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
// Enough cards in the row that a long fling never reaches an end before it settles,
// but no more: every card is a 3D layer the phone has to composite.
const MIN_SLOTS = 15;
// useLayoutEffect warns during SSR; fall back to useEffect there.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Curved "cover flow" of featured projects: the centred card faces the viewer and the
 * others turn inward and recede, like screens on the inside of a ring.
 *
 * It is a native horizontal scroller (swipe on phone/iPad, trackpad, drag, arrows,
 * keyboard), snapping each card to the centre; the 3D look is applied per frame from
 * each card's distance to the centre, so it never fights the browser's scrolling.
 *
 * It loops: the projects are laid out several times in a row, and whenever the row
 * comes to rest it is moved, invisibly, back to the same card in the middle copy.
 */
export function FeatureCarousel({
  items,
  labels,
}: {
  items: FeatureItem[];
  labels: { view: string; prev: string; next: string; counter: string };
}) {
  const n = items.length;
  const loop = n > 1;
  const copies = loop ? Math.max(3, Math.ceil(MIN_SLOTS / n) | 1) : 1; // odd, so there is a middle copy
  const middle = Math.floor(copies / 2) * n; // first slot of the middle copy
  const slots = Array.from({ length: n * copies }, (_, s) => s);

  const trackRef = useRef<HTMLDivElement>(null);
  // Each card sits in a still "slot": the browser snaps to the slots, and only the
  // card inside is moved in 3D, so the snap points never shift while scrolling.
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const shadeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const frame = useRef(0);
  const anim = useRef(0);
  const settle = useRef(0);
  const touching = useRef(false);
  const activeSlot = useRef(middle);
  const drag = useRef({ id: -1, x: 0, left: 0, moved: false, v: 0, t: 0, lastX: 0 });
  // 0 = cards stacked behind the centre one, 1 = ring fully open (animated on first view).
  const spread = useRef(0);
  // Slot positions, measured once (and on resize) so a frame never reads layout.
  const geo = useRef<{ centers: number[]; w: number; gap: number; half: number } | null>(null);
  const hidden = useRef<boolean[]>([]);
  const [slot, setSlot] = useState(middle); // slot nearest the centre
  const [ready, setReady] = useState(false);
  const reduce = useReducedMotion();
  const active = mod(slot, n); // which project that is

  const measure = useCallback(() => {
    const track = trackRef.current;
    const els = slotRefs.current;
    if (!track || !els[0]) return null;
    const w = els[0].offsetWidth || 1;
    geo.current = {
      centers: els.map((el) => (el ? el.offsetLeft + el.offsetWidth / 2 : 0)),
      w,
      gap: (els[1] ? els[1].offsetLeft - els[0].offsetLeft : w) / w, // distance between cards, in card widths
      half: track.clientWidth / 2,
    };
    return geo.current;
  }, []);

  /**
   * Places every card for the current scroll position. It reads one number (scrollLeft,
   * or the value a glide just set) and then only writes styles, so the browser never has
   * to recalculate layout in the middle of a frame.
   */
  const layout = useCallback(
    (scrollLeft?: number) => {
      const track = trackRef.current;
      const g = geo.current ?? measure();
      if (!track || !g) return;
      const center = (scrollLeft ?? track.scrollLeft) + g.half;
      const open = spread.current;
      let nearest = activeSlot.current;
      let nearestDist = Infinity;
      for (let i = 0; i < g.centers.length; i++) {
        const card = cardRefs.current[i];
        const slotEl = slotRefs.current[i];
        if (!card || !slotEl) continue;
        const d = (g.centers[i] - center) / g.w; // distance in card widths
        const abs = Math.abs(d);
        if (abs < nearestDist) {
          nearestDist = abs;
          nearest = i;
        }
        if (abs > 4.6) {
          // Off to the side and fully faded: keep it out of the paint, touch it no more.
          if (!hidden.current[i]) {
            card.style.visibility = "hidden";
            hidden.current[i] = true;
          }
          continue;
        }
        if (hidden.current[i]) {
          card.style.visibility = "";
          hidden.current[i] = false;
        }
        const a = Math.min(abs, 5);
        const s = Math.sign(d);
        // Where each card should appear (in card widths from the centre): side cards
        // stack ever tighter, like panels running round the inside of a ring.
        const k = Math.floor(Math.min(a, 4));
        const t = Math.min(a, 4) - k;
        const shown = RING[k] + (RING[Math.min(k + 1, 4)] - RING[k]) * t + Math.max(a - 4, 0) * 0.2;
        const tx = s * (shown * open - a * g.gap) * g.w;
        const rot = reduce ? 0 : -s * Math.min(a * 60, 62) * open;
        const z = -Math.min(a, 3) * g.w * 0.16;
        const scale = 1 - Math.min(a, 4) * 0.04;
        card.style.transform = `translate3d(${tx.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        slotEl.style.zIndex = String(100 - Math.round(a * 10));
        const fade = Math.max(0, 1 - Math.max(a - 3.6, 0));
        card.style.opacity = String(a < 0.5 ? fade : fade * open);
        const shade = shadeRefs.current[i];
        if (shade) shade.style.opacity = String(Math.min(a * 0.14, 0.45));
      }
      if (nearest !== activeSlot.current) {
        activeSlot.current = nearest;
        setSlot(nearest);
      }
    },
    [measure, reduce],
  );

  const offsetFor = useCallback(
    (s: number) => {
      const g = geo.current ?? measure();
      if (!g) return null;
      return g.centers[Math.max(0, Math.min(g.centers.length - 1, s))] - g.half;
    },
    [measure],
  );

  /** Once the row is at rest, swap to the same project in the middle copy (looks identical). */
  const recenter = useCallback(() => {
    const track = trackRef.current;
    if (!track || !loop || anim.current || touching.current || drag.current.id !== -1) return;
    const target = middle + mod(activeSlot.current, n);
    if (target === activeSlot.current) return;
    const from = offsetFor(activeSlot.current);
    const to = offsetFor(target);
    if (from === null || to === null) return;
    // Keep any sub-pixel offset so nothing visibly shifts.
    const next = to + (track.scrollLeft - from);
    track.scrollLeft = next;
    layout(next);
  }, [layout, loop, middle, n, offsetFor]);

  const onScroll = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => layout());
    clearTimeout(settle.current);
    settle.current = window.setTimeout(recenter, 160);
  }, [layout, recenter]);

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
        layout(to);
        recenter();
        return;
      }
      const duration = Math.min(1150, 700 + Math.abs(dist) * 0.22);
      const t0 = performance.now();
      track.style.scrollSnapType = "none";
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        // easeInOutQuart: a gentle start, a long soft landing
        const e = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
        const left = from + dist * e;
        track.scrollLeft = left;
        layout(left);
        if (t < 1) {
          anim.current = requestAnimationFrame(tick);
        } else {
          anim.current = 0;
          track.style.scrollSnapType = "";
          recenter();
        }
      };
      anim.current = requestAnimationFrame(tick);
    },
    [layout, recenter, reduce, stopGlide],
  );

  const goToSlot = useCallback(
    (s: number, instant = false) => {
      const target = offsetFor(s);
      if (target === null) return;
      if (instant) {
        stopGlide();
        trackRef.current!.scrollLeft = target;
        layout(target);
      } else {
        glideTo(target);
      }
    },
    [glideTo, layout, offsetFor, stopGlide],
  );

  /** Go to a project by its index, the short way round the ring. */
  const goToProject = useCallback(
    (i: number) => {
      const cur = activeSlot.current;
      let delta = mod(i - mod(cur, n), n);
      if (loop && delta > n / 2) delta -= n;
      goToSlot(cur + delta);
    },
    [goToSlot, loop, n],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      const next = activeSlot.current + dir;
      if (!loop && (next < 0 || next >= n)) return;
      goToSlot(next);
    },
    [goToSlot, loop, n],
  );

  // Start on the first project, in the middle copy, so the ring is full on both sides.
  useIsoLayoutEffect(() => {
    if (reduce) spread.current = 1;
    goToSlot(middle, true);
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
    // iOS fires resize whenever the address bar slides during a page scroll; only a
    // real width change needs the ring rebuilt.
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      measure();
      goToSlot(activeSlot.current, true);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(anim.current);
      clearTimeout(settle.current);
    };
  }, [goToSlot, measure]);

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
    let best = activeSlot.current;
    let bestDist = Infinity;
    slotRefs.current.forEach((slotEl, i) => {
      if (!slotEl) return;
      const dist = Math.abs(slotEl.offsetLeft + slotEl.offsetWidth / 2 - projected);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    goToSlot(best);
    // The click that follows this pointerup must not open a card; clear the flag after it.
    setTimeout(() => {
      d.moved = false;
    }, 0);
  };

  const onCardClick = (e: React.MouseEvent, s: number) => {
    if (drag.current.moved) {
      e.preventDefault();
      return;
    }
    // A side card first comes to the centre; the centred one opens the project.
    if (s !== activeSlot.current) {
      e.preventDefault();
      goToSlot(s);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  };

  const current = items[active];
  const arrow =
    "grid size-11 place-items-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink hover:bg-white/[0.06]";

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={labels.counter}>
      {/* Soft glow under the ring */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[10%] top-[30%] h-[50%] rounded-full opacity-70"
        style={{ background: "radial-gradient(closest-side, var(--accent-soft), transparent)" }}
      />
      <div
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        onDragStart={(e) => e.preventDefault()}
        onWheel={stopGlide}
        onTouchStart={() => {
          stopGlide();
          touching.current = true;
        }}
        onTouchEnd={() => {
          touching.current = false;
        }}
        onTouchCancel={() => {
          touching.current = false;
        }}
        className={`relative flex snap-x snap-mandatory gap-6 overflow-x-auto overflow-y-hidden overscroll-x-contain py-10 [perspective:2000px] [scrollbar-width:none] [-webkit-overflow-scrolling:touch] md:cursor-grab [&::-webkit-scrollbar]:hidden ${
          ready ? "opacity-100" : "opacity-0"
        } transition-opacity duration-700 [--card:min(80vw,30rem)] [padding-inline:calc(50%-var(--card)/2)] sm:[--card:min(60vw,34rem)] lg:[--card:min(42vw,44rem)]`}
      >
        {slots.map((s) => {
          const item = items[mod(s, n)];
          // Only the middle copy is reachable by keyboard and screen readers; the
          // copies either side are there to look continuous.
          const isCopy = loop && (s < middle || s >= middle + n);
          return (
            <div
              key={`${item.id}-${s}`}
              ref={(el) => {
                slotRefs.current[s] = el;
              }}
              aria-hidden={isCopy || undefined}
              className="pointer-events-none relative w-[var(--card)] shrink-0 snap-center [transform-style:preserve-3d]"
            >
              <Link
                ref={(el) => {
                  cardRefs.current[s] = el;
                }}
                href={item.href}
                draggable={false}
                tabIndex={isCopy ? -1 : undefined}
                onClick={(e) => onCardClick(e, s)}
                onFocus={() => s !== activeSlot.current && goToSlot(s)}
                data-cursor={s === slot ? labels.view : undefined}
                aria-label={item.title}
                aria-current={s === slot ? "true" : undefined}
                className="group pointer-events-auto relative block aspect-[16/10] w-full overflow-hidden rounded-[20px] border border-line-strong bg-surface shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] [backface-visibility:hidden] focus-visible:outline-offset-4 md:rounded-[24px]"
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
                    shadeRefs.current[s] = el;
                  }}
                  className="pointer-events-none absolute inset-0 bg-[#050816] opacity-0"
                />
              </Link>
            </div>
          );
        })}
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
                    {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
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

        {loop && (
          <div className="flex items-center gap-5 md:pt-1">
            <div className="flex items-center gap-2" aria-hidden>
              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={-1}
                  onClick={() => goToProject(i)}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    i === active ? "w-6 bg-accent" : "w-1.5 bg-white/25 hover:bg-white/50"
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => step(-1)} aria-label={labels.prev} className={arrow}>
                <span aria-hidden>←</span>
              </button>
              <button type="button" onClick={() => step(1)} aria-label={labels.next} className={arrow}>
                <span aria-hidden>→</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
