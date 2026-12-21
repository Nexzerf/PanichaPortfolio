import Link from "next/link";
import { Media } from "../Media";
import { Reveal } from "../../motion/Reveal";

type Portal = {
  side: "software" | "creative";
  title: string;
  desc: string;
  count: number;
  unit: string;
  /** Up to three images picked in /admin → Settings (left, centre, right). Empty = text only. */
  images: string[];
};

/**
 * Two doors into the work page — Software and Creative. Each shows the images chosen in
 * /admin as a small fan that opens on hover; with none chosen the card is text and light
 * only. Only transforms animate, so it stays smooth on phones.
 */
export function WorkPortals({ portals, cta }: { portals: Portal[]; cta: string }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 md:gap-6 [--creative:#e0569b]">
      {portals.map((p, i) => {
        const tint = p.side === "software" ? "var(--accent)" : "var(--creative)";
        const images = p.images.slice(0, 3);
        const hasImages = images.length > 0;
        const vertical = p.side === "creative";
        return (
          <Reveal key={p.side} delay={i * 0.1}>
            <Link
              href={`/work?side=${p.side}`}
              data-cursor={cta}
              className={`group relative flex flex-col overflow-hidden rounded-[28px] border border-line bg-surface/60 p-7 shadow-[var(--shadow-card)] transition-[border-color,transform] duration-500 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-white/20 md:p-9 ${
                hasImages ? "min-h-[clamp(30rem,52vw,36rem)]" : "min-h-[clamp(17rem,34vw,22rem)] justify-between"
              }`}
              style={{ ["--tint" as string]: tint }}
            >
              {/* Pool of colour: moves up on hover (transform only, no repaint) */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 -bottom-1/2 h-full translate-y-[18%] opacity-70 transition-transform duration-700 ease-[var(--ease-out)] group-hover:translate-y-0"
                style={{ background: "radial-gradient(60% 55% at 50% 100%, color-mix(in oklab, var(--tint) 50%, transparent), transparent 70%)" }}
              />
              {!hasImages && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-4 bottom-[-0.18em] select-none font-mono text-[clamp(7rem,16vw,12rem)] leading-none text-white/[0.04] transition-transform duration-700 ease-[var(--ease-out)] group-hover:-translate-x-3 group-hover:-translate-y-2"
                >
                  {vertical ? "▶" : "</>"}
                </span>
              )}

              <div className="relative flex items-start justify-between gap-6">
                <p className="kicker flex items-center gap-3">
                  <span className="inline-block h-px w-8" style={{ background: "var(--tint)" }} aria-hidden />
                  {String(i + 1).padStart(2, "0")}
                </p>
                <p className="text-right">
                  <span className="block font-display text-[clamp(2rem,4.4vw,3.2rem)] font-light tabular-nums leading-none">{p.count}</span>
                  <span className="text-xs text-ink-3">{p.unit}</span>
                </p>
              </div>

              <div className={`relative ${hasImages ? "mt-2" : ""}`}>
                <h3 className="font-display text-[clamp(2.4rem,5.4vw,4rem)] font-light leading-none tracking-tight">{p.title}</h3>
                <p className="mt-3 max-w-xs text-ink-2">{p.desc}</p>
                <span className="mt-6 inline-flex w-fit items-center gap-3 rounded-full border border-white/15 bg-black/40 px-5 py-2.5 font-display text-sm transition-colors duration-500 group-hover:border-[var(--tint)]">
                  {cta}
                  <span aria-hidden className="transition-transform duration-500 group-hover:translate-x-1.5">
                    →
                  </span>
                </span>
              </div>

              {hasImages && (
                // The fan sits at the bottom and runs off the card's edge.
                <div aria-hidden className="relative -mb-16 mt-auto h-[clamp(11rem,22vw,14rem)] w-full md:-mb-20">
                  {images.map((src, k) => {
                    const pos = images.length === 1 ? 0 : k - (images.length - 1) / 2; // -1, 0, 1
                    return (
                      <div
                        key={`${k}-${src}`}
                        className={`absolute bottom-0 left-1/2 overflow-hidden rounded-[14px] border border-white/15 bg-surface-2 shadow-[0_24px_50px_-20px_rgb(0_0_0/0.85)] transition-transform duration-700 ease-[var(--ease-out)] ${
                          vertical ? "aspect-[9/16] h-full" : "aspect-[16/10] w-[min(64%,20rem)]"
                        } [transform:translateX(calc(-50%+var(--x)))_rotate(var(--r))_translateY(var(--y))] group-hover:[transform:translateX(calc(-50%+var(--hx)))_rotate(var(--hr))_translateY(var(--hy))]`}
                        style={{
                          zIndex: 10 - Math.abs(pos),
                          ["--x" as string]: `${pos * (vertical ? 46 : 22)}%`,
                          ["--r" as string]: `${pos * 6}deg`,
                          ["--y" as string]: `${Math.abs(pos) * 7}%`,
                          ["--hx" as string]: `${pos * (vertical ? 66 : 32)}%`,
                          ["--hr" as string]: `${pos * 9}deg`,
                          ["--hy" as string]: `${Math.abs(pos) * 3 - 6}%`,
                        }}
                      >
                        <Media src={src} alt="" sizes={vertical ? "200px" : "320px"} />
                      </div>
                    );
                  })}
                </div>
              )}
            </Link>
          </Reveal>
        );
      })}
    </div>
  );
}
