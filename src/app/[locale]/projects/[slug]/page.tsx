import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, SectionIntro } from "../../../../components/page-header";
import { RichContent } from "../../../../components/rich-content";
import { PublishedAttachments } from "../../../../components/published-attachments";
import {
  loadRelatedRecords,
  RelatedRecords,
} from "../../../../components/public/related-records";
import {
  ActionLink,
  Container,
  StatusIndicator,
  TextLink,
} from "../../../../components/ui";
import { copy as contentCopy } from "../../../../lib/content/copy";
import {
  previewImage,
  previewLabels,
  previewProjects,
} from "../../../../lib/content/demo";
import {
  formatEvidenceDate,
  localize,
  localizeList,
} from "../../../../lib/content/localize";
import { pageMetadata } from "../../../../lib/content/metadata";
import { contentRepository } from "../../../../lib/content/repository";
import type { ProjectMaturity } from "../../../../lib/content/types";
import { isLocale } from "../../../../lib/locales";
import { loadGitHubEvidence } from "../../../../lib/integrations/github-publication";
import { localeHref } from "../../../../lib/site";
import { isRichContent, isSafeRichLink } from "../../../../lib/content/rich";
import {
  loadPublishedAttachments,
  loadPublishedProject,
  publishedDataEnabled,
} from "../../../../lib/supabase/publication";
import { z } from "zod";

export const dynamic = "force-dynamic";

function findProject(slug: string) {
  return (
    contentRepository.getProject(slug) ??
    previewProjects().find((project) => project.slug === slug)
  );
}

const maturityTone = {
  completed: "success",
  "in-progress": "warning",
  maintained: "info",
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  if (publishedDataEnabled()) {
    const row = await loadPublishedProject(locale, slug);
    return row?.title && row.summary
      ? pageMetadata(row.title, row.summary, locale, `/projects/${slug}`)
      : {};
  }
  const project = findProject(slug);
  if (!project) return {};
  return pageMetadata(
    localize(project.title, locale),
    localize(project.summary, locale),
    locale,
    `/projects/${project.slug}`,
  );
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  if (publishedDataEnabled()) {
    const row = await loadPublishedProject(locale, slug);
    if (!row?.title || !row.summary) notFound();
    const [attachments, related, [github]] = await Promise.all([
      loadPublishedAttachments(row.id ? [row.id] : []),
      loadRelatedRecords(locale, [row.id]),
      loadGitHubEvidence(locale, row.id ? [row.id] : []),
    ]);
    const repositoryUrl = github?.url ?? row.repository_url;
    const copy = contentCopy[locale];
    const body = z.object({ blocks: z.unknown() }).safeParse(row.body);
    return (
      <Container as="main" id="main" tabIndex={-1} className="page">
        <TextLink href={localeHref(locale, "/projects")}>
          {copy.common.backToProjects}
        </TextLink>
        <PageHeader title={row.title} lead={row.summary}>
          {isSafeRichLink(repositoryUrl) && (
            <ActionLink href={repositoryUrl}>
              {copy.common.viewRepository}
            </ActionLink>
          )}
        </PageHeader>
        <PublishedAttachments locale={locale} attachments={attachments} />
        <RelatedRecords locale={locale} records={related} />
        {body.success && isRichContent(body.data.blocks) && (
          <RichContent
            blocks={body.data.blocks}
            asset={(id) =>
              z.uuid().safeParse(id).success
                ? { src: `/api/media/${id}`, width: 800, height: 450 }
                : undefined
            }
          />
        )}
      </Container>
    );
  }
  const project = findProject(slug);
  if (!project) notFound();
  const preview = previewProjects().some((item) => item.slug === slug);

  const copy = contentCopy[locale];
  const maturityLabel = (maturity: ProjectMaturity) =>
    maturity === "completed"
      ? copy.projects.maturity.completed
      : maturity === "maintained"
        ? copy.projects.maturity.maintained
        : copy.projects.maturity.inProgress;

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <nav className="breadcrumb" aria-label={copy.projects.allProjects}>
        <TextLink href={localeHref(locale, "/projects")}>
          {copy.common.backToProjects}
        </TextLink>
      </nav>

      <PageHeader
        kicker={preview ? previewLabels[locale] : copy.projects.caseStudy}
        title={localize(project.title, locale)}
        lead={localize(project.summary, locale)}
      >
        <div className="detail-actions">
          {preview ? null : (
            <ActionLink href={project.repository}>
              {copy.common.viewRepository}
              <span aria-hidden="true"> ↗</span>
            </ActionLink>
          )}
          <StatusIndicator tone={maturityTone[project.maturity]}>
            {maturityLabel(project.maturity)}
          </StatusIndicator>
          <span className="detail-category">
            {copy.projects.categories[project.category]}
          </span>
        </div>
      </PageHeader>

      <div className="detail-meta">
        <div>
          <h2 className="detail-meta-title">{copy.projects.technologies}</h2>
          <ul className="tech-list" aria-label={copy.projects.technologies}>
            {project.technologies.map((technology) => (
              <li key={technology}>{technology}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="detail-meta-title">{copy.projects.role}</h2>
          <p>{localize(project.role, locale)}</p>
        </div>
      </div>

      <ul className="highlight-list">
        {localizeList(project.highlights, locale).map((highlight) => (
          <li key={highlight}>{highlight}</li>
        ))}
      </ul>

      <section
        className="page-section case-study"
        aria-labelledby="case-study-title"
      >
        <SectionIntro id="case-study-title" title={copy.projects.caseStudy} />
        <RichContent
          blocks={project.caseStudy[locale]}
          asset={preview ? previewImage : undefined}
        />
      </section>

      {project.provenance.length > 0 ? (
        <aside className="evidence-note">
          <h2>{copy.projects.sourceTitle}</h2>
          <ul>
            {project.provenance.map((source) => (
              <li key={`${source.kind}-${source.label}`}>
                {source.url ? (
                  <TextLink href={source.url}>{source.label}</TextLink>
                ) : (
                  <span>{source.label}</span>
                )}
                <span className="evidence-date">
                  {copy.common.lastReviewed}:{" "}
                  {formatEvidenceDate(locale, source.accessed)}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </Container>
  );
}
