"use client";
import { useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { NaturalImage } from "./Media";
import { ImageViewer, type ViewerImage, type ViewerLabels } from "./ImageViewer";

const ratioOf = (i: ViewerImage) => (i.width && i.height ? i.width / i.height : 16 / 9);

/**
 * Project pictures as a swipeable slider. Every slide has the same height and is as wide as its
 * picture, so nothing is cropped and tall phone screenshots sit side by side on large screens.
 * It is a native scroller with snap; tapping a slide opens the full-screen viewer.
 */
export function ProjectSlider({ images, labels, label }: { images: ViewerImage[]; labels: ViewerLabels; label: string }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const reduce = useReducedMotion();

  const ratios = images.map(ratioOf);
  const landscape = ratios.filter((r) => r >= 1);
  // Pictures all landscape: just tall enough for the squarest one. With portrait ones in the
  // mix, phones get a taller row so those aren't tiny.
  const base = landscape.length ? Math.min(...landscape) : 0.8;
  const mixed = landscape.length < images.length;

  const scrollTo = (i: number, smooth = true) => {
    const track = trackRef.current;
    const el = track?.children[Math.max(0, Math.min(images.length - 1, i))] as HTMLElement | undefined;
    if (!track || !el) return;
    track.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2, behavior: smooth && !reduce ? "smooth" : "instant" });
  };

  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track) return;
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let dist = Infinity;
      [...track.children].forEach((c, i) => {
        const el = c as HTMLElement;
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      setActive(best);
    });
  };

  const arrow =
    "grid size-11 place-items-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink hover:bg-white/[0.06] disabled:pointer-events-none disabled:opacity-25";

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label} className="[container-type:inline-size]">
      <ul
        ref={trackRef}
        onScroll={onScroll}
        // overflow-y must be hidden: left to itself it becomes "auto", and on iPhones a fraction of
        // a pixel too much height is enough for the pictures to bounce up and down inside the row.
        className={`relative flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain [--w:min(100cqw-2*var(--gutter),var(--container)-2*var(--gutter))] [scrollbar-width:none] md:gap-5 [&::-webkit-scrollbar]:hidden ${
          mixed ? "[--h:min(74svh,var(--w)*1.2)] md:[--h:min(74svh,var(--w)/var(--base))]" : "[--h:min(74svh,var(--w)/var(--base))]"
        }`}
        style={{ "--base": base } as React.CSSProperties}
      >
        {images.map((img, i) => (
          <li
            key={img.id}
            className="flex h-[var(--h)] w-[var(--s)] shrink-0 snap-center items-center first:ml-[calc((100cqw-var(--s))/2)] last:mr-[calc((100cqw-var(--s))/2)]"
            style={{ "--s": `min(var(--w), var(--h) * ${ratios[i]})` } as React.CSSProperties}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              data-cursor={labels.view}
              aria-label={`${labels.view}: ${img.alt}`}
              // The outline is drawn on top (a border would add to the height and overflow the row).
              className="relative block w-full cursor-zoom-in overflow-hidden rounded-[18px] bg-surface after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-line md:rounded-[20px]"
            >
              <NaturalImage
                src={img.url}
                alt=""
                width={img.width}
                height={img.height}
                sizes={ratios[i] >= 1 ? "(min-width: 1280px) 1150px, 100vw" : "(min-width: 768px) 420px, 60vw"}
              />
            </button>
          </li>
        ))}
      </ul>

      {images.length > 1 && (
        <div className="container-x mt-6 flex items-center justify-between gap-6">
          <p className="font-display text-sm tabular-nums text-ink-3" aria-live="polite">
            <span className="text-ink">{String(active + 1).padStart(2, "0")}</span> / {String(images.length).padStart(2, "0")}
          </p>
          <div aria-hidden className="flex flex-1 items-center justify-center gap-2">
            {images.map((img, i) => (
              <span
                key={img.id}
                className={`h-1.5 rounded-full transition-all duration-500 ${i === active ? "w-6 bg-accent" : "w-1.5 bg-white/25"}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => scrollTo(active - 1)} disabled={active === 0} aria-label={labels.prev} className={arrow}>
              ←
            </button>
            <button type="button" onClick={() => scrollTo(active + 1)} disabled={active === images.length - 1} aria-label={labels.next} className={arrow}>
              →
            </button>
          </div>
        </div>
      )}

      <ImageViewer
        images={images}
        index={open}
        onIndex={(i) => {
          setOpen(i);
          scrollTo(i, false); // so closing lands on the picture last seen
        }}
        onClose={() => setOpen(null)}
        labels={labels}
      />
    </div>
  );
}

/** A single picture (the project's main image) that opens in the same viewer. */
export function ViewableImage({ image, sizes, labels }: { image: ViewerImage; sizes: string; labels: ViewerLabels }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-cursor={labels.view}
        aria-label={`${labels.view}: ${image.alt}`}
        className="block w-full cursor-zoom-in"
      >
        <NaturalImage src={image.url} alt={image.alt} sizes={sizes} preload />
      </button>
      <ImageViewer images={[image]} index={open ? 0 : null} onIndex={() => {}} onClose={() => setOpen(false)} labels={labels} />
    </>
  );
}
