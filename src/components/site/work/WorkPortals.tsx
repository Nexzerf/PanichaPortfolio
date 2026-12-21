import Link from "next/link";
import { Media } from "../Media";
import { Reveal } from "../../motion/Reveal";
import { pick } from "@/lib/i18n/pick";
import { projectCover } from "@/lib/site";
import type { Lang, ProjectWithRelations } from "@/lib/types";

type Portal = {
  side: "software" | "creative";
  title: string;
  desc: string;
  count: number;
  unit: string;
  covers: ProjectWithRelations[];
};

/**
 * Two doors into the work page — Software and Creative — each with a fan of covers that
 * opens up on hover. Replaces the long all-work grid on the home page.
 */
export function WorkPortals({ portals, lang, cta }: { portals: Portal[]; lang: Lang; cta: string }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 md:gap-6 [--creative:#e0569b]">
      {portals.map((p, i) => {
        const tint = p.side === "software" ? "var(--accent)" : "var(--creative)";
        const covers = p.covers.slice(0, 3);
        return (
          <Reveal key={p.side} delay={i * 0.12}>
            <Link
              href={`/work?side=${p.side}`}
              data-cursor={cta}
              className="group relative flex h-[clamp(26rem,52vw,34rem)] flex-col justify-between overflow-hidden rounded-[28px] border border-line bg-surface/60 p-7 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-700 ease-[var(--ease-out)] hover:border-white/20 md:p-9"
              style={{ ["--tint" as string]: tint }}
            >
              {/* Light pooling at the bottom, stronger on hover */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 opacity-50 transition-opacity duration-700 group-hover:opacity-90"
                style={{ background: "radial-gradient(70% 60% at 50% 100%, color-mix(in oklab, var(--tint) 45%, transparent), transparent 70%)" }}
              />

              <div className="relative z-10 flex items-start justify-between gap-6">
                <div>
                  <p className="kicker mb-4 flex items-center gap-3">
                    <span className="inline-block h-px w-8" style={{ background: "var(--tint)" }} aria-hidden />
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h3 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] font-light leading-none tracking-tight">{p.title}</h3>
                  <p className="mt-3 max-w-xs text-ink-2">{p.desc}</p>
                  <span className="mt-6 inline-flex w-fit items-center gap-3 rounded-full border border-white/15 bg-black/40 px-5 py-2.5 font-display text-sm backdrop-blur-sm transition-colors duration-500 group-hover:border-white/30">
                    {cta}
                    <span aria-hidden className="transition-transform duration-500 group-hover:translate-x-1.5">
                      →
                    </span>
                  </span>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block font-display text-[clamp(2rem,4.4vw,3.2rem)] font-light tabular-nums leading-none">{p.count}</span>
                  <span className="text-xs text-ink-3">{p.unit}</span>
                </p>
              </div>

              {/* Fan of covers */}
              <div aria-hidden className="relative z-0 mx-auto -mb-16 h-[58%] w-full max-w-[26rem] md:-mb-20">
                {covers.map((c, k) => {
                  const pos = k - (covers.length - 1) / 2; // -1, 0, 1
                  const vertical = p.side === "creative";
                  return (
                    <div
                      key={c.id}
                      className={`absolute bottom-0 left-1/2 overflow-hidden rounded-[16px] border border-white/15 bg-surface-2 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.8)] transition-transform duration-700 ease-[var(--ease-out)] ${
                        vertical ? "aspect-[9/16] h-[95%]" : "aspect-[16/10] w-[66%]"
                      } [transform:translateX(calc(-50%+var(--x)))_rotate(var(--r))_translateY(var(--y))] group-hover:[transform:translateX(calc(-50%+var(--hx)))_rotate(var(--hr))_translateY(var(--hy))]`}
                      style={{
                        zIndex: 10 - Math.abs(pos),
                        ["--x" as string]: `${pos * 14}%`,
                        ["--r" as string]: `${pos * 6}deg`,
                        ["--y" as string]: `${Math.abs(pos) * 6}%`,
                        ["--hx" as string]: `${pos * (vertical ? 62 : 30)}%`,
                        ["--hr" as string]: `${pos * (vertical ? 10 : 7)}deg`,
                        ["--hy" as string]: `${Math.abs(pos) * 2 - 8}%`,
                      }}
                    >
                      <Media src={projectCover(c)} alt="" label={pick(c, "title", lang)} sizes="320px" />
                    </div>
                  );
                })}
              </div>

            </Link>
          </Reveal>
        );
      })}
    </div>
  );
}
