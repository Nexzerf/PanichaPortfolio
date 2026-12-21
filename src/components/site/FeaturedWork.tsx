import { FeatureCarousel, type FeatureItem } from "./FeatureCarousel";
import { pick, pickLang } from "@/lib/i18n/pick";
import type { Lang, ProjectWithRelations } from "@/lib/types";

/**
 * Featured projects as a curved, swipeable carousel. Only what the cards and caption
 * show is sent to the browser.
 */
export function FeaturedWork({
  projects,
  lang,
  labels,
}: {
  projects: ProjectWithRelations[];
  lang: Lang;
  labels: { view: string; prev: string; next: string; counter: string };
}) {
  const items: FeatureItem[] = projects.map((p) => ({
    id: p.id,
    href: `/work/${p.slug}`,
    title: pick(p, "title", lang),
    titleLang: pickLang(p, "title", lang),
    short: pick(p, "short", lang),
    shortLang: pickLang(p, "short", lang),
    meta: [p.categories.map((c) => pick(c, "name", lang)).join(" · "), p.year].filter(Boolean).join(" — "),
    image: p.thumbnail_url ?? p.hero_url,
  }));
  return <FeatureCarousel items={items} labels={labels} />;
}
