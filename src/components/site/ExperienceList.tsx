"use client";
import { AnimatePresence, m, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useRef, useState } from "react";
import { pick, pickLang } from "@/lib/i18n/pick";
import type { Experience, Lang } from "@/lib/types";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Compact experience list: each role is one line — title, organisation, period — and
 * opens to its description on click. A rail on the left fills as the list scrolls past.
 */
export function ExperienceList({ items, lang }: { items: Experience[]; lang: Lang }) {
  const ref = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });

  return (
    <ol ref={ref} className="relative">
      {/* Rail: a faint line, filled with light as you scroll through the list */}
      <span aria-hidden className="absolute bottom-6 left-[11px] top-6 w-px bg-line md:left-[15px]" />
      <m.span
        aria-hidden
        className="absolute bottom-6 left-[11px] top-6 w-px origin-top bg-gradient-to-b from-accent via-accent to-[color-mix(in_oklab,var(--accent)_30%,transparent)] shadow-[0_0_12px_var(--accent)] md:left-[15px]"
        style={{ scaleY: reduce ? 1 : fill }}
      />

      {items.map((e, i) => {
        const isOpen = open === e.id;
        const description = pick(e, "description", lang);
        const meta = [...new Set([pick(e, "org", lang), pick(e, "location", lang)].filter(Boolean))].join(" · ");
        return (
          <m.li
            key={e.id}
            className="relative"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-8% 0px" }}
            transition={{ duration: 0.7, ease: EASE, delay: Math.min(i * 0.08, 0.3) }}
          >
            <button
              type="button"
              aria-expanded={description ? isOpen : undefined}
              aria-controls={description ? `exp-${e.id}` : undefined}
              disabled={!description}
              onClick={() => setOpen(isOpen ? null : e.id)}
              className="group relative grid w-full grid-cols-[24px_1fr_auto] items-start gap-x-5 rounded-[20px] py-5 pr-2 text-left transition-colors duration-500 hover:bg-white/[0.025] disabled:cursor-default md:grid-cols-[32px_1fr_auto_auto] md:gap-x-8 md:py-6 md:pr-5"
            >
              {/* Node on the rail */}
              <span aria-hidden className="relative mt-2 grid size-6 place-items-center md:size-8">
                <span
                  className={`size-2.5 rounded-full transition-all duration-500 ${
                    isOpen ? "scale-125 bg-accent shadow-[0_0_0_5px_var(--accent-soft),0_0_20px_2px_var(--accent)]" : "bg-[#1b2554] ring-1 ring-accent/60 group-hover:bg-accent"
                  }`}
                />
              </span>

              <span className="min-w-0">
                <span lang={pickLang(e, "title", lang)} className="block font-display text-[clamp(1.1rem,2vw,1.5rem)] font-light leading-snug text-ink">
                  {pick(e, "title", lang)}
                </span>
                {meta && <span className="mt-1 block text-sm text-ink-3">{meta}</span>}
              </span>

              {e.period ? (
                <span className="col-start-2 row-start-2 mt-2 w-fit rounded-full border border-line px-3 py-1 font-display text-xs tabular-nums text-ink-2 md:col-start-3 md:row-start-1 md:mt-1.5">
                  {e.period}
                </span>
              ) : (
                <span className="hidden md:block" />
              )}

              {description && (
                <span
                  aria-hidden
                  className={`col-start-3 row-start-1 mt-1 grid size-9 place-items-center rounded-full border border-line text-ink-2 transition-all duration-500 group-hover:border-ink group-hover:text-ink md:col-start-4 ${
                    isOpen ? "rotate-45 border-accent bg-accent/15 text-ink" : ""
                  }`}
                >
                  +
                </span>
              )}
            </button>

            <AnimatePresence initial={false}>
              {isOpen && description && (
                <m.div
                  id={`exp-${e.id}`}
                  key="body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="overflow-hidden"
                >
                  <p
                    lang={pickLang(e, "description", lang)}
                    className="max-w-3xl whitespace-pre-line pb-7 pl-[44px] pr-4 leading-relaxed text-ink-2 md:pl-[64px]"
                  >
                    {description}
                  </p>
                </m.div>
              )}
            </AnimatePresence>

            {i < items.length - 1 && <span aria-hidden className="ml-[44px] block h-px bg-line md:ml-[64px]" />}
          </m.li>
        );
      })}
    </ol>
  );
}
