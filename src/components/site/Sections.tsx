import { Reveal, RevealText } from "../motion/Reveal";
import { pick, pickLang } from "@/lib/i18n/pick";
import type { Award, Lang, Skill } from "@/lib/types";

export function SectionHeader({
  index,
  kicker,
  title,
  aside,
}: {
  index?: string;
  kicker?: string;
  title: string;
  aside?: React.ReactNode;
}) {
  return (
    <header className="mb-16 flex flex-col gap-6 border-b border-line pb-8 md:mb-24 md:flex-row md:items-end md:justify-between">
      <div>
        {(index || kicker) && (
          <Reveal className="kicker mb-5 flex items-center gap-3">
            {index && <span className="text-accent">{index}</span>}
            {kicker && <span>{kicker}</span>}
          </Reveal>
        )}
        <RevealText as="h2" text={title} className="font-display text-h1 font-light tracking-tight" />
      </div>
      {aside && <Reveal delay={0.15}>{aside}</Reveal>}
    </header>
  );
}

export function AwardList({ items, lang }: { items: Award[]; lang: Lang }) {
  return (
    <ul className="border-t border-line">
      {items.map((a, i) => (
        <Reveal
          as="li"
          key={a.id}
          delay={Math.min(i * 0.05, 0.3)}
          className="group grid gap-2 border-b border-line py-7 transition-colors duration-500 hover:bg-white/[0.02] md:grid-cols-[100px_1fr_1fr] md:items-baseline md:gap-8 md:px-4"
        >
          <span className="font-display text-sm text-accent">{a.year}</span>
          <h3 lang={pickLang(a, "title", lang)} className="font-display text-xl font-light transition-transform duration-500 group-hover:translate-x-1.5">
            {pick(a, "title", lang)}
          </h3>
          <div className="text-ink-3">
            <p className="text-ink-2">{pick(a, "issuer", lang)}</p>
            {pick(a, "description", lang) && <p className="mt-1 text-sm">{pick(a, "description", lang)}</p>}
          </div>
        </Reveal>
      ))}
    </ul>
  );
}

/** Skills grouped by their group label, rendered as quiet text chips. */
export function SkillGroups({ items, lang }: { items: Skill[]; lang: Lang }) {
  const groups = new Map<string, Skill[]>();
  for (const s of items) {
    const g = pick(s, "group", lang) || "—";
    groups.set(g, [...(groups.get(g) ?? []), s]);
  }
  return (
    <div className="grid gap-10 sm:grid-cols-2">
      {[...groups.entries()].map(([group, skills], i) => (
        <Reveal key={group} delay={i * 0.06}>
          <h3 className="kicker mb-4">{group}</h3>
          <ul className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <li
                key={s.id}
                className="rounded-full border border-line px-4 py-1.5 text-sm text-ink-2 transition-colors duration-300 hover:border-accent hover:text-ink"
              >
                {pick(s, "name", lang)}
              </li>
            ))}
          </ul>
        </Reveal>
      ))}
    </div>
  );
}
