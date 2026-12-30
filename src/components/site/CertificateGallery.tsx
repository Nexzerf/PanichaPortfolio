"use client";
import { AnimatePresence, m } from "motion/react";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Media } from "./Media";
import { canOptimizeImage, normalizeImageUrl } from "@/lib/site";
import { pick, pickLang } from "@/lib/i18n/pick";
import type { Certificate, Lang } from "@/lib/types";

const EASE = [0.16, 1, 0.3, 1] as const;

export type CertificateLabels = {
  view: string;
  pdf: string;
  verify: string;
  close: string;
  prev: string;
  next: string;
  pause: string;
  play: string;
  viewAll: string;
  marquee: string;
  unit: string;
  hint: string;
};

type IndexedCert = { item: Certificate; index: number };

/**
 * Certificates as a compact dual-row marquee (rows glide slowly in opposite directions),
 * keeping vertical height short on phones while showing many certificates at once.
 * Supports pause/play, hover-to-pause on desktop, a "View all" grid toggle, and a full-screen
 * viewer with full description, PDF, verification links, keyboard navigation, and mobile swipe.
 */
export function CertificateGallery({ items, lang, labels }: { items: Certificate[]; lang: Lang; labels: CertificateLabels }) {
  const [open, setOpen] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);
  const swipeX = useRef<number | null>(null);
  const isOpen = open !== null;

  const rows = useMemo<IndexedCert[][]>(() => {
    const indexed = items.map((item, index) => ({ item, index }));
    if (indexed.length < 4) return [indexed];
    // Alternate indices so both rows open with the newest / highest-priority certificates.
    return [indexed.filter((_, i) => i % 2 === 0), indexed.filter((_, i) => i % 2 === 1)];
  }, [items]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.activeElement as HTMLElement | null;
    // Only restore focus on close for keyboard navigation; pointer/touch clicks would
    // otherwise leave focus inside the marquee row after closing the viewer.
    returnFocus.current = prev?.matches?.(":focus-visible") ? prev : null;
    closeRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % items.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length));
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      (returnFocus.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [isOpen, items.length]);

  const c = open !== null ? items[open] : null;
  const canMarquee = items.length > 1;

  const renderCard = (entry: IndexedCert, compact: boolean, hiddenFromAT = false) => {
    const { item, index } = entry;
    const title = pick(item, "title", lang);
    const meta = [pick(item, "issuer", lang), item.issued].filter(Boolean).join(" · ");
    return (
      <button
        type="button"
        tabIndex={hiddenFromAT ? -1 : undefined}
        onClick={() => setOpen(index)}
        data-cursor={labels.view}
        className="group flex h-full w-full flex-col overflow-hidden rounded-[16px] border border-line bg-[#070b1f] text-left transition-[border-color,box-shadow,transform] duration-500 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-accent/60 hover:shadow-[0_0_0_1px_var(--accent),0_20px_40px_-24px_var(--accent)] sm:rounded-[20px]"
      >
        <div
          className={`relative aspect-[1.414/1] overflow-hidden bg-[radial-gradient(80%_80%_at_50%_30%,#16245e,#060a1c)] ${
            compact ? "p-2.5 sm:p-3.5" : "p-3 sm:p-4"
          }`}
        >
          <div className="relative h-full w-full overflow-hidden rounded-md shadow-[0_14px_34px_-16px_rgb(0_0_0/0.9)]">
            <Media
              src={item.image_url}
              alt={hiddenFromAT ? "" : title}
              label="✦"
              sizes={compact ? "(min-width: 1024px) 310px, (min-width: 640px) 260px, 210px" : "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"}
              className="!object-contain transition-transform duration-[1.2s] ease-[var(--ease-out)] group-hover:scale-[1.04]"
            />
          </div>
        </div>
        <div className={`flex flex-1 flex-col gap-1 ${compact ? "px-3 py-2.5 sm:px-4 sm:py-3.5" : "p-3 sm:p-4"}`}>
          {meta && <p className="kicker line-clamp-1 !text-[10px] sm:!text-[11px]">{meta}</p>}
          <h3
            lang={pickLang(item, "title", lang)}
            className="line-clamp-2 font-display text-sm font-medium leading-snug sm:text-base"
          >
            {title}
          </h3>
        </div>
      </button>
    );
  };

  return (
    <>
      <m.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        {!canMarquee || showAll ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {items.map((item, index) => (
              <li key={item.id}>{renderCard({ item, index }, false)}</li>
            ))}
          </ul>
        ) : (
          <div
            className="cert-marquee -mx-[var(--gutter)] space-y-1.5 sm:mx-0 sm:space-y-2"
            data-paused={paused || isOpen ? "true" : undefined}
          >
            {rows.map((row, rowIdx) => {
              // Repeat each half enough times so ultrawide monitors never see an empty gap.
              const repeat = Math.max(1, Math.ceil(8 / row.length));
              const halfLen = row.length * repeat;
              const reverse = rowIdx % 2 === 1;
              const duration = Math.round(halfLen * (reverse ? 6.5 : 5.5));
              const copies = Array.from({ length: repeat }, (_, r) => r);

              return (
                <div key={rowIdx} className="cert-marquee-row py-2">
                  <div
                    className="cert-marquee-track"
                    data-reverse={reverse ? "true" : undefined}
                    style={{ "--marquee-duration": `${duration}s` } as CSSProperties}
                  >
                    {[0, 1].map((half) => (
                      <div
                        key={half}
                        aria-hidden={half === 1 || undefined}
                        className={`flex shrink-0 gap-3.5 pr-3.5 sm:gap-5 sm:pr-5 ${half === 1 ? "cert-marquee-clone" : ""}`}
                      >
                        {copies.map((copy) =>
                          row.map((entry) => {
                            const isClone = half === 1 || copy > 0;
                            return (
                              <div
                                key={`${half}-${copy}-${entry.item.id}`}
                                aria-hidden={isClone || undefined}
                                className={`w-[210px] shrink-0 sm:w-[260px] lg:w-[310px] ${copy > 0 ? "cert-marquee-clone" : ""}`}
                              >
                                {renderCard(entry, true, isClone)}
                              </div>
                            );
                          }),
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {canMarquee && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-ink-3 sm:text-sm">
              <span className="font-display tabular-nums text-accent">
                {String(items.length).padStart(2, "0")} {labels.unit}
              </span>
              <span className="hidden text-ink-3/70 sm:inline">· {labels.hint}</span>
            </div>

            <div className="flex items-center gap-2">
              {!showAll && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-pressed={paused}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong px-3.5 font-display text-xs text-ink transition-colors hover:border-ink hover:bg-white/[0.06]"
                >
                  <span aria-hidden className="text-[10px]">
                    {paused ? "▶" : "❚❚"}
                  </span>
                  {paused ? labels.play : labels.pause}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAll((s) => !s)}
                aria-expanded={showAll}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong px-3.5 font-display text-xs text-ink transition-colors hover:border-accent hover:text-accent"
              >
                {showAll ? labels.marquee : labels.viewAll}
              </button>
            </div>
          </div>
        )}
      </m.div>

      <AnimatePresence>
        {c && open !== null && (
          <m.div
            key="cert-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={pick(c, "title", lang)}
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#02040c]/95 p-4 sm:p-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(null)}
            onTouchStart={(e) => {
              swipeX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (swipeX.current === null || items.length <= 1) return;
              const dx = (e.changedTouches[0]?.clientX ?? swipeX.current) - swipeX.current;
              swipeX.current = null;
              if (dx < -48) setOpen((open + 1) % items.length);
              else if (dx > 48) setOpen((open - 1 + items.length) % items.length);
            }}
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(null)}
              aria-label={labels.close}
              className="fixed right-3 top-3 z-10 grid size-11 place-items-center rounded-full border border-line-strong bg-black/60 text-lg sm:right-6 sm:top-6"
            >
              ✕
            </button>
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label={labels.prev}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen((open - 1 + items.length) % items.length);
                  }}
                  className="fixed left-2 top-1/2 z-10 hidden size-12 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-black/60 hover:border-accent hover:text-accent md:grid lg:left-6"
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={labels.next}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen((open + 1) % items.length);
                  }}
                  className="fixed right-2 top-1/2 z-10 hidden size-12 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-black/60 hover:border-accent hover:text-accent md:grid lg:right-6"
                >
                  →
                </button>
              </>
            )}

            <AnimatePresence mode="wait">
              <m.div
                key={c.id}
                onClick={(e) => e.stopPropagation()}
                className="my-auto flex w-full max-w-6xl flex-col items-center gap-6 lg:flex-row lg:items-center lg:gap-10"
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <div className="w-full lg:flex-[1.6]">
                  {c.image_url ? (
                    // Served through Next's optimiser (same as the cards); width/height are only hints — CSS keeps the real aspect.
                    <Image
                      src={normalizeImageUrl(c.image_url)}
                      alt={pick(c, "title", lang)}
                      width={1800}
                      height={1273}
                      sizes="(min-width: 1024px) 60vw, 100vw"
                      quality={90}
                      unoptimized={!canOptimizeImage(normalizeImageUrl(c.image_url))}
                      className="mx-auto h-auto max-h-[70svh] w-auto max-w-full rounded-lg shadow-[0_0_0_1px_var(--line),0_40px_120px_-40px_var(--accent)]"
                    />
                  ) : null}
                </div>
                <div className="w-full lg:flex-1">
                  {[pick(c, "issuer", lang), c.issued].filter(Boolean).length > 0 && (
                    <p className="kicker mb-3 text-accent">{[pick(c, "issuer", lang), c.issued].filter(Boolean).join(" · ")}</p>
                  )}
                  <h2 lang={pickLang(c, "title", lang)} className="font-display text-[clamp(1.4rem,3vw,2rem)] font-light leading-tight">
                    {pick(c, "title", lang)}
                  </h2>
                  {pick(c, "description", lang) && (
                    <p lang={pickLang(c, "description", lang)} className="mt-4 whitespace-pre-line leading-relaxed text-ink-2">
                      {pick(c, "description", lang)}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {c.file_url && (
                      <a href={c.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-display text-sm font-medium leading-none text-white">
                        {labels.pdf} ↗
                      </a>
                    )}
                    {c.credential_url && (
                      <a href={c.credential_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 font-display text-sm leading-none hover:border-ink">
                        {labels.verify} ↗
                      </a>
                    )}
                    {items.length > 1 && (
                      <div className="flex items-center gap-2 md:hidden">
                        <button
                          type="button"
                          aria-label={labels.prev}
                          onClick={() => setOpen((open - 1 + items.length) % items.length)}
                          className="grid size-10 place-items-center rounded-full border border-line-strong text-sm hover:border-accent"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          aria-label={labels.next}
                          onClick={() => setOpen((open + 1) % items.length)}
                          className="grid size-10 place-items-center rounded-full border border-line-strong text-sm hover:border-accent"
                        >
                          →
                        </button>
                      </div>
                    )}
                    <span className="font-display text-xs tabular-nums text-ink-3">
                      {open + 1} / {items.length}
                    </span>
                  </div>
                </div>
              </m.div>
            </AnimatePresence>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
