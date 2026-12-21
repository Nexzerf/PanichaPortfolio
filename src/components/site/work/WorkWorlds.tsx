"use client";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useState } from "react";
import { SoftwareGrid } from "./SoftwareGrid";
import { CreativeShelves } from "./CreativeShelves";
import type { WorkLabels } from "@/lib/i18n/dictionary";
import type { Category, Lang, ProjectWithRelations } from "@/lib/types";
import type { Shelf, WorkSide } from "@/lib/work";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * The work page's two worlds — Software and Creative — behind one big switch.
 * Each world has its own layout and its own light: blue for software, magenta for creative.
 * The choice is mirrored to ?side= so it can be linked to.
 */
export function WorkWorlds({
  software,
  softwareFilters,
  shelves,
  creativeCount,
  lang,
  labels,
  initialSide,
  initialFilter,
  focusShelf,
}: {
  software: ProjectWithRelations[];
  softwareFilters: { category: Category; count: number }[];
  shelves: Shelf[];
  creativeCount: number;
  lang: Lang;
  labels: WorkLabels;
  initialSide: WorkSide;
  initialFilter?: string;
  focusShelf?: string;
}) {
  const [side, setSide] = useState<WorkSide>(initialSide);
  const reduce = useReducedMotion();

  const choose = (next: WorkSide) => {
    if (next === side) return;
    setSide(next);
    const url = new URL(window.location.href);
    url.searchParams.set("side", next);
    url.searchParams.delete("category");
    window.history.replaceState(null, "", url);
  };

  const tabs = [
    { key: "software" as const, label: labels.software, desc: labels.softwareDesc, count: software.length, unit: labels.projects, glyph: "</>" },
    { key: "creative" as const, label: labels.creative, desc: labels.creativeDesc, count: creativeCount, unit: labels.pieces, glyph: "▶" },
  ].filter((t) => t.count > 0);

  return (
    <div className="relative [--creative:#e0569b]">
      {/* Ambient light of the current world */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 h-[640px] overflow-hidden">
        <div
          className={`absolute left-[10%] top-0 h-full w-[80%] rounded-full blur-[120px] transition-opacity duration-1000 ${side === "software" ? "opacity-60" : "opacity-0"}`}
          style={{ background: "radial-gradient(closest-side, color-mix(in oklab, var(--accent) 45%, transparent), transparent)" }}
        />
        <div
          className={`absolute left-[10%] top-0 h-full w-[80%] rounded-full blur-[120px] transition-opacity duration-1000 ${side === "creative" ? "opacity-60" : "opacity-0"}`}
          style={{ background: "radial-gradient(closest-side, color-mix(in oklab, var(--creative) 40%, transparent), transparent)" }}
        />
      </div>

      {tabs.length > 1 && (
        <div className="container-x relative">
          <div role="tablist" aria-label={labels.side} className="grid grid-cols-2 gap-2 rounded-[28px] border border-line bg-white/[0.02] p-2 backdrop-blur-sm sm:gap-3">
            {tabs.map((t) => {
              const on = side === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`tab-${t.key}`}
                  aria-selected={on}
                  aria-controls={`panel-${t.key}`}
                  onClick={() => choose(t.key)}
                  className="group relative overflow-hidden rounded-[22px] px-4 py-4 text-left transition-colors duration-500 sm:px-7 sm:py-6"
                >
                  {on && (
                    <m.span
                      layoutId="world-pill"
                      className="absolute inset-0 rounded-[22px]"
                      style={{
                        background:
                          t.key === "software"
                            ? "linear-gradient(135deg, color-mix(in oklab, var(--accent) 38%, #0b1230), #0b1230 70%)"
                            : "linear-gradient(135deg, color-mix(in oklab, var(--creative) 34%, #120a24), #120a24 70%)",
                        boxShadow: `0 0 0 1px ${t.key === "software" ? "color-mix(in oklab, var(--accent) 50%, transparent)" : "color-mix(in oklab, var(--creative) 50%, transparent)"}, 0 20px 60px -30px ${t.key === "software" ? "var(--accent)" : "var(--creative)"}`,
                      }}
                      transition={{ type: "spring", stiffness: 300, damping: 32 }}
                    />
                  )}
                  <span className="relative flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className={`block font-display text-[clamp(1.15rem,3vw,2rem)] font-light leading-none tracking-tight transition-colors duration-500 ${on ? "text-ink" : "text-ink-3 group-hover:text-ink-2"}`}>
                        {t.label}
                      </span>
                      <span className={`mt-2 hidden text-sm transition-colors duration-500 sm:block ${on ? "text-ink-2" : "text-ink-3"}`}>{t.desc}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span
                        aria-hidden
                        className={`font-mono text-xs transition-colors duration-500 ${on ? (t.key === "software" ? "text-accent" : "text-[var(--creative)]") : "text-ink-3"}`}
                      >
                        {t.glyph}
                      </span>
                      <span className={`mt-1 font-display text-[clamp(1.4rem,3.4vw,2.6rem)] font-light tabular-nums leading-none transition-colors duration-500 ${on ? "text-ink" : "text-ink-3"}`}>
                        {t.count}
                      </span>
                      <span className="mt-1 text-[11px] text-ink-3">{t.unit}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="relative mt-14 md:mt-20">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={side}
            role="tabpanel"
            id={`panel-${side}`}
            aria-labelledby={`tab-${side}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -20, filter: "blur(8px)" }}
            transition={{ duration: 0.55, ease: EASE }}
          >
            {side === "software" ? (
              <div className="container-x">
                <SoftwareGrid
                  projects={software}
                  filters={softwareFilters}
                  lang={lang}
                  labels={labels}
                  initialFilter={initialFilter}
                />
              </div>
            ) : (
              <CreativeShelves shelves={shelves} lang={lang} labels={labels} focus={focusShelf} />
            )}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
