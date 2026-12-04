import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../components/page-header";
import {
  ProjectExplorer,
  type ProjectSummary,
} from "../../../components/project-explorer";
import { Container, StatePanel, TextLink } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { localize } from "../../../lib/content/localize";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import { site } from "../../../lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].projects;
  return pageMetadata(copy.title, copy.lead, locale, "/projects");
}

export default async function ProjectsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  const projects = contentRepository.listProjects();

  const summaries: ProjectSummary[] = projects.map((project) => ({
    id: project.id,
    slug: project.slug,
    title: localize(project.title, locale),
    summary: localize(project.summary, locale),
    category: project.category,
    maturity: project.maturity,
    technologies: project.technologies,
    featured: project.featured,
  }));

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader
        kicker={copy.projects.kicker}
        title={copy.projects.title}
        lead={copy.projects.lead}
      />
      {summaries.length > 0 ? (
        <section
          className="page-section"
          aria-labelledby="projects-index-title"
        >
          <h2 className="visually-hidden" id="projects-index-title">
            {copy.projects.allProjects}
          </h2>
          <ProjectExplorer
            locale={locale}
            projects={summaries}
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
      ) : (
        <section className="page-section">
          <StatePanel kind="empty" title={copy.projects.emptyTitle}>
            {copy.projects.emptyBody}{" "}
            <TextLink href={site.github}>GitHub</TextLink>
          </StatePanel>
        </section>
      )}
    </Container>
  );
}
