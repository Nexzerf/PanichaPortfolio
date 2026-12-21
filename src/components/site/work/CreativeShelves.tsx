"use client";
import Link from "next/link";
import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Media } from "../Media";
import { ProjectLightbox } from "../ProjectLightbox";
import { pick, pickLang } from "@/lib/i18n/pick";
import { isVideoFile, projectCover, videoEmbed } from "@/lib/site";
import type { WorkLabels } from "@/lib/i18n/dictionary";
import type { Lang, ProjectWithRelations } from "@/lib/types";
import { isVerticalProject, type Shelf } from "@/lib/work";

const EASE = [0.16, 1, 0.3, 1] as const;
const playable = (p: ProjectWithRelations) => Boolean(p.video_url && (videoEmbed(p.video_url) || isVideoFile(p.video_url)));

/**
 * Creative work as rows ("shelves"), one per kind — short-form, AI clips, films … —
 * each scrolling sideways like a streaming app. Chips at the top jump to a row; clips
 * play in the in-page player, which steps through the row they came from.
 */
export function CreativeShelves({
  shelves,
  lang,
  labels,
  focus,
}: {
  shelves: Shelf[];
  lang: Lang;
  labels: WorkLabels;
  /** Category slug of a row to scroll to on arrival (from an old ?category= link). */
  focus?: string;
}) {
  const [player, setPlayer] = useState<{ list: ProjectWithRelations[]; index: number } | null>(null);
  const name = (s: Shelf) => (s.category ? pick(s.category, "name", lang) : labels.creative);
  const shelfId = (s: Shelf) => `shelf-${s.category?.slug ?? "other"}`;

  useEffect(() => {
    if (!focus) return;
    const el = document.getElementById(`shelf-${focus}`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
  }, [focus]);

  return (
    <div>
      {shelves.length > 1 && (
        <nav aria-label={labels.jump} className="container-x mb-12 flex flex-wrap gap-2">
          {shelves.map((s) => (
            <a
              key={s.key}
              href={`#${shelfId(s)}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(shelfId(s))?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="group relative rounded-full border border-line px-4 py-2 font-display text-sm text-ink-2 transition-colors duration-300 hover:border-[var(--creative)] hover:text-ink"
            >
              {name(s)}
              <span className="ml-1.5 text-[0.7em] tabular-nums opacity-60">{s.projects.length}</span>
            </a>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-16 md:gap-20">
        {shelves.map((s, row) => (
          <ShelfRow
            key={s.key}
            id={shelfId(s)}
            title={name(s)}
            shelf={s}
            row={row}
            lang={lang}
            labels={labels}
            onPlay={(p) => {
              const list = s.projects.filter(playable);
              setPlayer({ list, index: Math.max(0, list.findIndex((x) => x.id === p.id)) });
            }}
          />
        ))}
      </div>

      <ProjectLightbox
        projects={player?.list ?? []}
        index={player?.index ?? null}
        onChange={(index) => setPlayer((cur) => (cur ? { ...cur, index } : cur))}
        onClose={() => setPlayer(null)}
        lang={lang}
        labels={labels}
      />
    </div>
  );
}

function ShelfRow({
  id,
  title,
  shelf,
  row,
  lang,
  labels,
  onPlay,
}: {
  id: string;
  title: string;
  shelf: Shelf;
  row: number;
  lang: Lang;
  labels: WorkLabels;
  onPlay: (p: ProjectWithRelations) => void;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  // Mostly vertical clips → a tall row; mostly landscape → a shorter one.
  const tall = shelf.projects.filter(isVerticalProject).length >= shelf.projects.length / 2;

  const update = () => {
    const t = trackRef.current;
    if (!t) return;
    setEdges({ start: t.scrollLeft < 8, end: t.scrollLeft + t.clientWidth >= t.scrollWidth - 8 });
  };
  useEffect(update, []);

  const page = (dir: 1 | -1) => {
    const t = trackRef.current;
    if (t) t.scrollBy({ left: dir * t.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section id={id} aria-label={title} className="scroll-mt-28">
      <m.div
        className="container-x mb-5 flex items-end justify-between gap-6"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-10% 0px" }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        <h3 className="flex items-baseline gap-3 font-display text-[clamp(1.4rem,2.6vw,2rem)] font-light tracking-tight">
          <span className="font-display text-xs tabular-nums text-[var(--creative)]">{String(row + 1).padStart(2, "0")}</span>
          {title}
          <span className="text-sm text-ink-3">{shelf.projects.length}</span>
        </h3>
        <div className="hidden gap-2 md:flex">
          <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label={labels.prev} className={arrowClass}>
            ←
          </button>
          <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label={labels.next} className={arrowClass}>
            →
          </button>
        </div>
      </m.div>

      <ul
        ref={trackRef}
        onScroll={update}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-4 pt-1 [mask-image:linear-gradient(to_right,transparent,#000_2%,#000_96%,transparent)] [padding-inline:max(var(--gutter),calc((100%-var(--container))/2+var(--gutter)))] [scroll-padding-inline:max(var(--gutter),calc((100%-var(--container))/2+var(--gutter)))] [scrollbar-width:none] md:gap-4 [&::-webkit-scrollbar]:hidden"
      >
        {shelf.projects.map((p, i) => (
          <m.li
            key={p.id}
            className="shrink-0 snap-start"
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "0px -5% 0px 0px" }}
            transition={{ duration: 0.7, ease: EASE, delay: Math.min(i * 0.06, 0.4) }}
          >
            <ClipCard project={p} lang={lang} tall={tall} labels={labels} onPlay={playable(p) ? () => onPlay(p) : undefined} />
          </m.li>
        ))}
      </ul>
    </section>
  );
}

const arrowClass =
  "grid size-10 place-items-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink hover:bg-white/[0.06] disabled:pointer-events-none disabled:opacity-25";

function ClipCard({
  project: p,
  lang,
  tall,
  labels,
  onPlay,
}: {
  project: ProjectWithRelations;
  lang: Lang;
  tall: boolean;
  labels: WorkLabels;
  onPlay?: () => void;
}) {
  const title = pick(p, "title", lang);
  const vertical = isVerticalProject(p);
  const hasVideo = Boolean(p.video_url);
  // Every card in a row shares its height; the width follows the clip's shape.
  const height = tall ? "h-[min(62vw,340px)] sm:h-[380px] lg:h-[420px]" : "h-[min(46vw,200px)] sm:h-[230px] lg:h-[260px]";
  const aspect = vertical ? "aspect-[9/16]" : hasVideo ? "aspect-video" : "aspect-[4/5]";

  return (
    <Link
      href={`/work/${p.slug}`}
      data-cursor={hasVideo ? labels.watch : labels.view}
      onClick={(e) => {
        if (!onPlay || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onPlay();
      }}
      className={`group relative block overflow-hidden rounded-[18px] border border-line bg-surface transition-[transform,border-color,box-shadow] duration-500 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:border-[var(--creative)] hover:shadow-[0_30px_60px_-25px_var(--creative)] ${height} ${aspect}`}
    >
      <Media
        src={projectCover(p)}
        alt={title}
        label={title}
        sizes={vertical ? "240px" : "460px"}
        className="transition-transform duration-[1.4s] ease-[var(--ease-out)] group-hover:scale-[1.07]"
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#06030f] via-[#06030f]/25 to-transparent opacity-90" />

      {hasVideo && (
        <>
          <span className="absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 font-display text-[10px] tracking-[0.16em] text-ink/90 backdrop-blur-sm">
            {vertical ? "9:16" : "16:9"}
          </span>
          <span
            aria-hidden
            className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 scale-75 place-items-center rounded-full bg-[var(--creative)] text-white opacity-0 shadow-[0_0_40px_-4px_var(--creative)] transition-[opacity,transform] duration-500 ease-[var(--ease-out)] group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
          >
            <span className="translate-x-0.5 text-lg">▶</span>
          </span>
        </>
      )}

      <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
        <h4
          lang={pickLang(p, "title", lang)}
          className="line-clamp-2 font-display text-sm font-medium leading-snug text-ink transition-transform duration-500 ease-[var(--ease-out)] group-hover:-translate-y-0.5 sm:text-[0.95rem]"
        >
          {title}
        </h4>
      </div>
    </Link>
  );
}
