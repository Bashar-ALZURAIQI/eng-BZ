import { notFound } from "next/navigation";
import { pageMetadata } from "../../lib/content/metadata";
import { researchMaturityLabels } from "../../lib/content/portfolio";
import {
  loadPortfolioDetail,
  type DetailGroup,
} from "../../lib/content/portfolio-detail";
import { isRichContent, isSafeRichLink } from "../../lib/content/rich";
import { phrase } from "../../lib/admin/labels";
import { isLocale } from "../../lib/locales";
import { loadPublishedAttachments } from "../../lib/supabase/publication";
import { PageHeader } from "../page-header";
import { PublishedAttachments } from "../published-attachments";
import { RichContent } from "../rich-content";
import { Container } from "../ui";
import { loadRelatedRecords, RelatedRecords } from "./related-records";

export type PortfolioDetailRoute = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function portfolioDetailMetadata(
  { params }: PortfolioDetailRoute,
  group: DetailGroup,
) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const record = await loadPortfolioDetail(locale, group, slug);
  return record
    ? pageMetadata(
        record.title,
        record.summary ?? "",
        locale,
        `/${group}/${slug}`,
      )
    : {};
}

export async function PortfolioDetail({
  params,
  group,
}: PortfolioDetailRoute & { group: DetailGroup }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const record = await loadPortfolioDetail(locale, group, slug);
  if (!record) notFound();
  const [attachments, related] = await Promise.all([
    loadPublishedAttachments([record.item_id]),
    loadRelatedRecords(locale, [record.item_id]),
  ]);
  const body = record.body;
  const blocks =
    body && typeof body === "object" && !Array.isArray(body)
      ? body.blocks
      : null;
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const credential = "credential" in record ? record.credential : null;
  const achievement = "achievement" in record ? record.achievement : null;
  const research = "research" in record ? record.research : null;
  const publication = "publication" in record ? record.publication : null;
  const article = "article" in record ? record.article : null;
  const verification =
    credential?.verification ??
    achievement?.verification ??
    research?.verification ??
    publication?.verification ??
    article?.verification;
  const fields = [
    [
      t("Issuer", "الجهة المانحة", "Veren kurum"),
      credential?.issuer ?? achievement?.issuer,
    ],
    [t("Issued", "تاريخ الإصدار", "Veriliş"), credential?.issued_at],
    [t("Awarded on", "تاريخ المنح", "Ödül tarihi"), achievement?.awarded_at],
    [t("Expires", "تاريخ الانتهاء", "Bitiş"), credential?.expires_at],
    [
      t("Credential identifier", "معرّف الاعتماد", "Belge kimliği"),
      credential?.credential_id,
    ],
    [
      t("Research state", "حالة البحث", "Araştırma durumu"),
      research?.maturity && t(...researchMaturityLabels[research.maturity]),
    ],
    [t("Started", "تاريخ البدء", "Başlangıç"), research?.started_at],
    [
      t("Completed on", "تاريخ الاكتمال", "Tamamlanma tarihi"),
      research?.completed_at,
    ],
    [
      t("Venue", "الملتقى أو الدورية", "Yayın veya etkinlik"),
      research?.venue ?? publication?.venue,
    ],
    [t("Collaboration", "التعاون", "İş birliği"), research?.collaboration],
    [
      t("Published on", "تاريخ النشر", "Yayın tarihi"),
      publication?.published_at ?? article?.published_at,
    ],
    [
      t("Verification", "التحقق", "Doğrulama"),
      verification &&
        {
          verified: t(
            "Verified by the owner",
            "تحقّق منه المالك",
            "Sahibi doğruladı",
          ),
          source_derived: t(
            "Based on source evidence",
            "مستند إلى دليل مصدري",
            "Kaynak kanıtına dayalı",
          ),
          unverified: t("Unverified", "غير متحقق منه", "Doğrulanmamış"),
        }[verification],
    ],
  ].filter(([, value]) => value);
  const link =
    credential?.verification_url ?? publication?.url ?? article?.canonical_url;
  const doi =
    publication?.verification === "verified" &&
    publication.doi &&
    /^10\.\d{4,9}\/[A-Za-z0-9._;()/:+-]+$/.test(publication.doi)
      ? publication.doi
      : null;
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={record.title} lead={record.summary ?? ""} />
      {fields.length > 0 && (
        <dl className="record-stack">
          {fields.map(([term, value]) => (
            <div className="record-row" key={term}>
              <dt>{term}</dt>
              <dd>
                <bdi>{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {link?.startsWith("https://") && isSafeRichLink(link) && (
        <a className="ui-link" href={link}>
          {t("View source", "عرض المصدر", "Kaynağı görüntüle")}
        </a>
      )}
      {doi && (
        <p>
          <a className="ui-link" href={`https://doi.org/${doi}`}>
            <bdi>{doi}</bdi>
          </a>
        </p>
      )}
      {isRichContent(blocks) && <RichContent blocks={blocks} />}
      <PublishedAttachments locale={locale} attachments={attachments} />
      <RelatedRecords locale={locale} records={related} />
    </Container>
  );
}
