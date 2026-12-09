import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, SectionIntro } from "../../../components/page-header";
import { SkillEvidence } from "../../../components/skill-evidence";
import { Container, StatusIndicator } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import {
  formatYearRange,
  localize,
  localizeList,
} from "../../../lib/content/localize";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import {
  loadPublishedAppearance,
  publishedDataEnabled,
} from "../../../lib/supabase/publication";
import { PublishedRecords } from "../../../components/published-records";
import { PublishedPortrait } from "../../../components/published-portrait";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].about;
  return pageMetadata(copy.title, copy.lead, locale, "/about");
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  if (publishedDataEnabled()) {
    const portrait = (await loadPublishedAppearance())?.portrait;
    return (
      <Container as="main" id="main" tabIndex={-1} className="page">
        <PageHeader title={copy.about.title} lead={copy.about.lead} />
        {portrait?.pages.about && portrait.placement !== "hidden" && (
          <PublishedPortrait config={portrait} locale={locale} />
        )}
        <PublishedRecords
          locale={locale}
          kinds={["profile", "education", "skill", "language", "gallery"]}
        />
      </Container>
    );
  }
  const profile = contentRepository.getProfile();
  const education = contentRepository.listEducation();
  const skills = contentRepository.listSkillGroups();
  const languages = contentRepository.listLanguages();
  const projects = contentRepository.listProjects();

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.about.title} lead={copy.about.lead} />

      <div className="profile-overview two-column">
        <section className="page-section" aria-labelledby="bio-title">
          <SectionIntro id="bio-title" title={copy.about.bioTitle} />
          <div className="prose-columns">
            <p className="prose-lead">{localize(profile.biography, locale)}</p>
          </div>
        </section>

        <section className="page-section" aria-labelledby="education-title">
          <SectionIntro
            id="education-title"
            title={copy.about.educationTitle}
          />
          {education.length > 0 ? (
            <ul className="record-stack">
              {education.map((record) => (
                <li className="record-row" key={record.id}>
                  <div>
                    <h3>{localize(record.programme, locale)}</h3>
                    <p>{localize(record.institution, locale)}</p>
                  </div>
                  <p className="record-meta">
                    {[
                      formatYearRange(locale, record, copy.common.present),
                      localize(record.location, locale),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <StatusIndicator tone="success">
                    {copy.common.verified}
                  </StatusIndicator>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="record-stack">
              <li className="record-row">
                <div>
                  <h3>{localize(profile.headline, locale)}</h3>
                  <p>{localize(profile.institution, locale)}</p>
                </div>
              </li>
            </ul>
          )}
        </section>
      </div>
      {skills.length > 0 ? (
        <section className="page-section" aria-labelledby="skills-title">
          <SectionIntro id="skills-title" title={copy.about.skillsTitle} />
          <SkillEvidence groups={skills} projects={projects} locale={locale} />
        </section>
      ) : null}
      {languages.length > 0 ? (
        <section className="page-section" aria-labelledby="languages-title">
          <SectionIntro
            id="languages-title"
            title={copy.about.languagesTitle}
          />
          <ul className="record-stack">
            {languages.map((record) => (
              <li className="record-row" key={record.id}>
                <h3>{localize(record.name, locale)}</h3>
                {record.level ? <p>{localize(record.level, locale)}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {profile.interests?.[locale].length || profile.goals?.[locale].length ? (
        <section className="page-section two-column">
          {profile.interests?.[locale].length ? (
            <div>
              <SectionIntro
                id="interests-title"
                title={copy.about.interestsTitle}
              />
              <ul className="tag-cloud">
                {localizeList(profile.interests, locale).map((interest) => (
                  <li key={interest}>{interest}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {profile.goals?.[locale].length ? (
            <div>
              <SectionIntro id="goals-title" title={copy.about.goalsTitle} />
              <ol className="goal-list">
                {localizeList(profile.goals, locale).map((goal) => (
                  <li key={goal}>{goal}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </section>
      ) : null}
    </Container>
  );
}
