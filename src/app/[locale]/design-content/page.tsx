import { notFound } from "next/navigation";
import { ProjectExplorer } from "../../../components/project-explorer";
import { SkillEvidence } from "../../../components/skill-evidence";
import { JourneyExplorer } from "../../../components/journey-explorer";
import { PageHeader } from "../../../components/page-header";
import { Container } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { previewLabels, previewProjects } from "../../../lib/content/demo";
import { isLocale } from "../../../lib/locales";

export default async function ContentPreview({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (process.env.NODE_ENV !== "development" || !isLocale(locale)) notFound();
  const copy = contentCopy[locale];
  const records = previewProjects();
  const projects = records.map((project) => ({
    id: project.id,
    slug: project.slug,
    title: project.title[locale],
    summary: project.summary[locale],
    category: project.category,
    maturity: project.maturity,
    technologies: project.technologies,
    featured: project.featured,
  }));

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader
        kicker={copy.projects.kicker}
        title={previewLabels[locale]}
        lead={copy.projects.allProjects}
      />
      <section className="page-section" aria-labelledby="preview-projects">
        <h2 id="preview-projects">{copy.projects.allProjects}</h2>
        <ProjectExplorer
          locale={locale}
          projects={projects}
          labels={{
            search: copy.common.search,
            searchPlaceholder: copy.common.searchPlaceholder,
            category: copy.common.filterCategory,
            technology: copy.common.filterTechnology,
            all: copy.common.all,
            results: copy.common.results,
            noResults: copy.common.noResults,
            clearFilters: copy.common.clearFilters,
            readMore: copy.common.readMore,
            maturity: copy.projects.maturity,
            categories: copy.projects.categories,
          }}
        />
      </section>
      <section className="page-section" aria-labelledby="preview-skills">
        <h2 id="preview-skills">{copy.about.mapTitle}</h2>
        <SkillEvidence
          groups={[
            {
              id: "preview-skills",
              title: {
                en: contentCopy.en.about.skillsTitle,
                ar: contentCopy.ar.about.skillsTitle,
                tr: contentCopy.tr.about.skillsTitle,
              },
              description: previewLabels,
              skills: [
                { name: "TypeScript", evidence: ["example-case-study"] },
              ],
            },
          ]}
          projects={records}
          locale={locale}
        />
      </section>
      <section className="page-section" aria-labelledby="preview-journey">
        <h2 id="preview-journey">{copy.journey.timelineTitle}</h2>
        <JourneyExplorer
          records={projects.map((project, index) => ({
            id: project.id,
            category: "technical",
            title: project.title,
            summary: project.summary,
            period: String(2024 + index),
            year: 2024 + index,
            organization: index === 0 ? "Lab A" : "Lab B",
          }))}
          labels={{
            category: copy.common.filterCategory,
            organization: copy.common.filterOrganization,
            year: copy.common.filterYear,
            all: copy.common.all,
            noResults: copy.journey.emptyBody,
            clearFilters: copy.common.clearFilters,
            categories: {
              education: copy.journey.education,
              experience: copy.journey.experience,
              technical: copy.journey.technical,
              leadership: copy.journey.leadership,
              volunteering: copy.journey.volunteering,
              community: copy.journey.community,
              conference: copy.journey.conference,
              milestone: copy.journey.milestone,
            },
          }}
        />
      </section>
    </Container>
  );
}
