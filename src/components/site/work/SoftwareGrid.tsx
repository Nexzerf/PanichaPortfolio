"use client";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, m, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { Media } from "../Media";
import { pick, pickLang } from "@/lib/i18n/pick";
import { projectCover } from "@/lib/site";
import type { WorkLabels } from "@/lib/i18n/dictionary";
import type { Category, Lang, ProjectWithRelations } from "@/lib/types";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Bento grid of software projects: featured work gets the big tiles, the rest fill rows of
 * three without leaving gaps. Filters re-flow the grid with a layout animation.
 */
export function SoftwareGrid({
  projects,
  filters,
  lang,
  labels,
  initialFilter = "all",
  onFilter,
}: {
  projects: ProjectWithRelations[];
  filters: { category: Category; count: number }[];
  lang: Lang;
  labels: WorkLabels;
  initialFilter?: string;
  onFilter?: (slug: string) => void;
}) {
  const [filter, setFilter] = useState(initialFilter);
  const visible =
    filter === "all"
      ? projects
      : projects.filter((p) => p.categories.some((c) => c.slug === filter || filters.find((f) => f.category.slug === filter)?.category.id === c.parent_id));
  const ordered = [...visible.filter((p) => p.featured), ...visible.filter((p) => !p.featured)];
  const spans = bentoSpans(ordered.map((p) => p.featured));

  const choose = (slug: string) => {
    setFilter(slug);
    onFilter?.(slug);
  };

  return (
    <div>
      {filters.length > 0 && (
        <LayoutGroup id="software-filter">
          <div role="group" aria-label={labels.filter} className="mb-10 flex flex-wrap gap-2">
            {[{ slug: "all", name: labels.all, count: projects.length }, ...filters.map((f) => ({ slug: f.category.slug, name: pick(f.category, "name", lang), count: f.count }))].map(
              (f) => {
                const on = filter === f.slug;
                return (
                  <button
                    key={f.slug}
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose(f.slug)}
                    className={`relative rounded-full px-4 py-2 font-display text-sm transition-colors duration-300 ${on ? "text-white" : "text-ink-2 hover:text-ink"}`}
                  >
                    {on ? (
                      <m.span layoutId="software-chip" className="absolute inset-0 rounded-full bg-white/12 ring-1 ring-white/20" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
                    ) : (
                      <span aria-hidden className="absolute inset-0 rounded-full border border-line" />
                    )}
                    <span className="relative">
                      {f.name}
                      <span className="ml-1.5 text-[0.7em] tabular-nums opacity-60">{f.count}</span>
                    </span>
                  </button>
                );
              },
            )}
          </div>
        </LayoutGroup>
      )}

      <m.ul layout className="grid gap-4 md:grid-cols-2 lg:grid-cols-6 lg:gap-5">
        <AnimatePresence mode="popLayout" initial={false}>
          {ordered.map((p, i) => (
            <m.li
              key={p.id}
              layout
              initial={{ opacity: 0, y: 30, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.6, ease: EASE, delay: Math.min(i * 0.05, 0.35) }}
              className={spans[i] === 3 ? "lg:col-span-3" : "lg:col-span-2"}
            >
              <SoftwareCard project={p} lang={lang} big={spans[i] === 3} index={i} labels={labels} />
            </m.li>
          ))}
        </AnimatePresence>
      </m.ul>
    </div>
  );
}

/**
 * Column spans on a 6-column grid: featured cards take half a row, the rest a third.
 * The leftovers are arranged so the last row is always full.
 */
function bentoSpans(featured: boolean[]): (2 | 3)[] {
  const spans: (2 | 3)[] = [];
  const big = featured.filter(Boolean).length;
  // Big tiles go in pairs; an odd one out joins the small ones.
  const pairs = big - (big % 2);
  for (let i = 0; i < featured.length; i++) spans.push(i < pairs ? 3 : 2);
  const small = featured.length - pairs;
  // A row of three small tiles is full; 1 or 2 left over become half-width tiles.
  const rest = small % 3;
  if (rest === 2) {
    spans[spans.length - 1] = 3;
    spans[spans.length - 2] = 3;
  } else if (rest === 1) {
    if (small >= 4) for (let k = 1; k <= 4; k++) spans[spans.length - k] = 3;
    else spans[spans.length - 1] = 3;
  }
  return spans;
}

/** Project tile that tilts toward the pointer, with a soft light following it. */
function SoftwareCard({
  project: p,
  lang,
  big,
  index,
  labels,
}: {
  project: ProjectWithRelations;
  lang: Lang;
  big: boolean;
  index: number;
  labels: WorkLabels;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const reduce = useReducedMotion();
  const title = pick(p, "title", lang);
  const short = pick(p, "short", lang);
  const tags = p.categories.map((c) => pick(c, "name", lang)).slice(0, 3);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    if (!reduce && e.pointerType === "mouse") {
      el.style.transform = `perspective(1100px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 7}deg) translateY(-4px)`;
    }
  };
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <Link
      ref={ref}
      href={`/work/${p.slug}`}
      data-cursor={labels.view}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-surface/70 shadow-[var(--shadow-card)] transition-[transform,border-color,box-shadow] duration-500 ease-[var(--ease-out)] will-change-transform [--mx:50%] [--my:0%] hover:border-white/20 hover:shadow-[0_40px_90px_-40px_var(--accent)]"
    >
      {/* Light that follows the pointer */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: "radial-gradient(520px circle at var(--mx) var(--my), rgb(120 150 255 / 0.16), transparent 45%)" }}
      />
      <div className={`relative overflow-hidden ${big ? "aspect-[16/9]" : "aspect-[16/10]"}`}>
        <Media
          src={projectCover(p)}
          alt={title}
          label={title}
          sizes={big ? "(min-width: 1024px) 50vw, (min-width: 768px) 50vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"}
          preload={index < 2}
          className="transition-transform duration-[1.4s] ease-[var(--ease-out)] group-hover:scale-[1.05]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0b1230] via-transparent to-transparent opacity-80" />
        {p.featured && (
          <span className="absolute left-4 top-4 rounded-full bg-black/55 px-3 py-1 font-display text-[11px] tracking-wider text-ink backdrop-blur-sm">
            ★ {labels.featured}
          </span>
        )}
      </div>

      <div className={`relative flex flex-1 flex-col ${big ? "gap-3 p-6 md:p-7" : "gap-2.5 p-5"}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {tags.map((t) => (
            <span key={t} className="rounded-full bg-accent/10 px-2.5 py-0.5 font-display text-[11px] text-[color-mix(in_oklab,var(--accent)_70%,white)] ring-1 ring-accent/25">
              {t}
            </span>
          ))}
          {p.year && <span className="ml-auto font-display text-xs tabular-nums text-ink-3">{p.year}</span>}
        </div>
        <h3
          lang={pickLang(p, "title", lang)}
          className={`font-display font-light leading-tight tracking-tight text-ink ${big ? "text-[clamp(1.5rem,2.4vw,2.1rem)]" : "text-xl"}`}
        >
          {title}
        </h3>
        {short && (
          <p lang={pickLang(p, "short", lang)} className={`text-ink-2 ${big ? "line-clamp-2 text-[0.98rem]" : "line-clamp-2 text-sm"} leading-relaxed`}>
            {short}
          </p>
        )}
        <span className="mt-auto inline-flex items-center gap-2 pt-2 font-display text-sm text-ink">
          <span className="link-underline">{labels.view}</span>
          <span aria-hidden className="transition-transform duration-500 group-hover:translate-x-1.5">
            →
          </span>
        </span>
      </div>
    </Link>
  );
}
