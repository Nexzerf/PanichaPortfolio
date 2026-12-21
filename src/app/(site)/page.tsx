import Link from "next/link";
import { Hero } from "@/components/site/Hero";
import { FeaturedWork } from "@/components/site/FeaturedWork";
import { AwardList, SectionHeader, SkillGroups } from "@/components/site/Sections";
import { ExperienceList } from "@/components/site/ExperienceList";
import { ContactSection } from "@/components/site/ContactSection";
import { Reveal } from "@/components/motion/Reveal";
import { WorkPortals } from "@/components/site/work/WorkPortals";
import { splitWork } from "@/lib/work";
import {
  getAwards,
  getCertificates,
  getCategories,
  getExperiences,
  getProfile,
  getPublishedProjects,
  getSiteSettings,
  getSkills,
  getSocialLinks,
} from "@/lib/data";
import { getTranslator } from "@/lib/i18n/server";
import { certificateLabels, contactLabels } from "@/lib/i18n/dictionary";
import { CertificateGallery } from "@/components/site/CertificateGallery";
import { pick } from "@/lib/i18n/pick";

export default async function HomePage() {
  const [{ lang, t }, settings, profile, projects, categories, skills, experiences, awards, certificates, socials] =
    await Promise.all([
      getTranslator(),
      getSiteSettings(),
      getProfile(),
      getPublishedProjects(),
      getCategories(),
      getSkills(),
      getExperiences(),
      getAwards(),
      getCertificates(),
      getSocialLinks(),
    ]);

  const featured = projects.filter((p) => p.featured);
  const selected = featured.length ? featured : projects.slice(0, 3);
  const split = splitWork(projects, categories);
  const work = experiences.filter((e) => e.kind === "work");
  const education = experiences.filter((e) => e.kind === "education");

  return (
    <>
      <Hero
        brand={settings.site_name}
        tagline={t("hero.tagline")}
        title={pick(profile, "job_title", lang)}
        subtitle={pick(profile, "hero_subtitle", lang)}
        location={pick(profile, "location", lang)}
        labels={{ viewWork: t("hero.viewWork"), contact: t("hero.contact"), scroll: t("hero.scroll") }}
      />

      {selected.length > 0 && (
        <section id="work" aria-label={t("section.selectedWork")} className="section-y overflow-hidden">
          <div className="container-x">
            <SectionHeader
              index="01"
              kicker={t("section.selectedWork.kicker")}
              title={t("section.selectedWork")}
              aside={
                <Link href="/work" className="kicker link-underline hover:text-ink">
                  {t("work.viewAll")} ({projects.length}) →
                </Link>
              }
            />
          </div>
          <FeaturedWork
            projects={selected}
            lang={lang}
            labels={{
              view: t("work.viewProject"),
              prev: t("work.prev"),
              next: t("work.next"),
              counter: t("section.selectedWork"),
            }}
          />
        </section>
      )}

      <section id="about" aria-label={t("section.about")} className="section-y">
        <div className="container-x">
          <SectionHeader index="02" kicker={t("nav.about")} title={t("section.about")} />
          <div>
            <div className="flex flex-col gap-14">
              <Reveal>
                <p className="max-w-4xl font-display text-[clamp(1.5rem,2.6vw,2.25rem)] font-light leading-snug">
                  {pick(profile, "short_bio", lang)}
                </p>
                <Link href="/about" className="mt-8 inline-flex items-center gap-3 font-display text-sm">
                  <span className="link-underline">{t("about.readMore")}</span>
                  <span aria-hidden>→</span>
                </Link>
              </Reveal>
              {skills.length > 0 && (
                <div>
                  <Reveal className="kicker mb-8">{t("section.skills")}</Reveal>
                  <SkillGroups items={skills} lang={lang} />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {(work.length > 0 || education.length > 0) && (
        <section id="experience" aria-label={t("section.experience")} className="section-y">
          <div className="container-x">
            <SectionHeader index="03" kicker={t("nav.experience")} title={t("section.experience")} />
            <div className="flex flex-col gap-16">
              {work.length > 0 && <ExperienceList items={work} lang={lang} />}
              {education.length > 0 && (
                <div>
                  <Reveal className="kicker mb-6">{t("section.education")}</Reveal>
                  <ExperienceList items={education} lang={lang} />
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {awards.length > 0 && (
        <section id="awards" aria-label={t("section.awards")} className="section-y">
          <div className="container-x">
            <SectionHeader index="04" kicker="Recognition" title={t("section.awards")} />
            <AwardList items={awards} lang={lang} />
          </div>
        </section>
      )}

      {certificates.length > 0 && (
        <section id="certificates" aria-label={t("section.certificates")} className="section-y">
          <div className="container-x">
            <SectionHeader index="05" kicker="Certificates" title={t("section.certificates")} />
            <CertificateGallery items={certificates} lang={lang} labels={certificateLabels(t)} />
          </div>
        </section>
      )}

      {projects.length > 0 && (
        <section id="all-work" aria-label={t("section.allWork")} className="section-y">
          <div className="container-x">
            <SectionHeader
              index="06"
              kicker="Archive"
              title={t("section.allWork")}
              aside={
                <Link href="/work" className="kicker link-underline hover:text-ink">
                  {t("work.viewAll")} ({projects.length}) →
                </Link>
              }
            />
            <WorkPortals
              cta={t("work.explore")}
              portals={[
                {
                  side: "software" as const,
                  title: t("work.software"),
                  desc: t("work.software.desc"),
                  count: split.software.length,
                  unit: t("work.count"),
                  images: [settings.portal_software_1, settings.portal_software_2, settings.portal_software_3].filter(
                    (x): x is string => Boolean(x),
                  ),
                },
                {
                  side: "creative" as const,
                  title: t("work.creative"),
                  desc: t("work.creative.desc"),
                  count: split.creative.length,
                  unit: t("work.pieces"),
                  images: [settings.portal_creative_1, settings.portal_creative_2, settings.portal_creative_3].filter(
                    (x): x is string => Boolean(x),
                  ),
                },
              ].filter((p) => p.count > 0)}
            />
          </div>
        </section>
      )}

      <ContactSection
        heading={pick(settings, "contact_heading", lang) || t("section.contact")}
        text={pick(settings, "contact_text", lang)}
        email={profile?.email ?? null}
        phone={profile?.phone ?? null}
        socials={socials}
        labels={contactLabels(t)}
      />
    </>
  );
}
