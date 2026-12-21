import type { Metadata } from "next";
import { WorkWorlds } from "@/components/site/work/WorkWorlds";
import { Reveal, RevealText } from "@/components/motion/Reveal";
import { getCategories, getPublishedProjects } from "@/lib/data";
import { getTranslator } from "@/lib/i18n/server";
import { workLabels } from "@/lib/i18n/dictionary";
import { forCards, splitWork, type WorkSide } from "@/lib/work";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("section.allWork"), alternates: { canonical: "/work" } };
}

export default async function WorkPage(props: PageProps<"/work">) {
  const { side, category } = await props.searchParams;
  const [{ lang, t }, projects, categories] = await Promise.all([
    getTranslator(),
    getPublishedProjects(),
    getCategories(),
  ]);
  const split = splitWork(projects.map(forCards), categories);

  // ?side=creative, or an old ?category=short-form link, picks the world to open on.
  const located = typeof category === "string" ? split.locate(category) : null;
  let initialSide: WorkSide = side === "creative" || side === "software" ? side : located?.side ?? "software";
  if (initialSide === "software" && split.software.length === 0) initialSide = "creative";
  if (initialSide === "creative" && split.creative.length === 0) initialSide = "software";

  return (
    <div className="relative pb-32 pt-40 md:pt-48">
      <span aria-hidden className="stars opacity-60" />
      <header className="container-x relative mb-12 md:mb-16">
        <Reveal className="kicker mb-6 flex items-center gap-3">
          <span className="inline-block h-px w-10 bg-accent" aria-hidden />
          {projects.length} {t("work.count")}
        </Reveal>
        <RevealText as="h1" immediate text={t("section.allWork")} className="font-display text-display font-light tracking-tight" />
      </header>
      <WorkWorlds
        software={split.software}
        softwareFilters={split.softwareFilters}
        shelves={split.shelves}
        creativeCount={split.creative.length}
        lang={lang}
        labels={workLabels(t)}
        initialSide={initialSide}
        initialFilter={located?.side === "software" ? located.slug : "all"}
        focusShelf={located?.side === "creative" ? located.slug : undefined}
      />
    </div>
  );
}
