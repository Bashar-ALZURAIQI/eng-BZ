import {
  portfolioTitles,
  audienceKinds,
  portfolioSections,
  type Audience,
} from "../../lib/content/portfolio";
import {
  loadPublishedAppearance,
  loadPublishedRecords,
  publishedDataEnabled,
} from "../../lib/supabase/publication";
import {
  appearancePortraitVisible,
  type AppearanceConfig,
} from "../../lib/design/appearance";
import { appearanceMotion } from "../../lib/design/appearance-motion";
import { createPublicSupabaseClient } from "../../lib/supabase/server";
import { z } from "zod";
import type { Locale } from "../../lib/locales";
import { locales } from "../../lib/locales";
import { localeHref } from "../../lib/site";
import { isRichContent, isSafeRichLink } from "../../lib/content/rich";
import { PageHeader, SectionIntro } from "../page-header";
import { RecordCards } from "../published-records";
import { PublishedPortrait } from "../published-portrait";
import { PortraitPlaceholder } from "../portrait-placeholder";
import { RichContent } from "../rich-content";
import { Container, TextLink } from "../ui";

const audienceRecords = z.array(
  z.object({
    item_id: z.uuid(),
    kind: z.string(),
    slug: z.string().nullable(),
    title: z.string(),
    summary: z.string().nullable(),
    featured: z.boolean(),
  }),
);

export const audiencePreview = z.object({
  records: audienceRecords,
  cv: z.uuid().nullable(),
});

export async function AudiencePage({
  locale,
  audience,
  appearance,
  ownerPreview = false,
  composition,
}: {
  locale: Locale;
  audience: Audience;
  appearance?: AppearanceConfig;
  ownerPreview?: boolean;
  composition?: z.infer<typeof audiencePreview>;
}) {
  const kinds = audienceKinds[audience];
  const selected =
    !composition && audience !== "skills" && publishedDataEnabled()
      ? await createPublicSupabaseClient().rpc("portfolio_audience_records", {
          p_audience: audience,
          p_locale: locale,
        })
      : null;
  const parsed = audienceRecords.safeParse(selected?.data);
  const records =
    audience === "skills"
      ? await loadPublishedRecords(locale, [...kinds])
      : (composition?.records ?? parsed.data ?? []);
  const intro = records.find((record) => record.kind === "profile");
  const identity = intro?.item_id
    ? (
        await createPublicSupabaseClient()
          .from("public_profile")
          .select("body,links")
          .eq("id", intro.item_id)
          .eq("locale", locale)
          .maybeSingle()
      ).data
    : null;
  const body = identity?.body;
  const blocks =
    body && typeof body === "object" && !Array.isArray(body)
      ? body.blocks
      : null;
  const links = z
    .array(z.object({ label: z.string(), url: z.string() }))
    .safeParse(identity?.links);
  const approvedLinks = links.success
    ? links.data.filter(
        ({ url }) => url.startsWith("https://") && isSafeRichLink(url),
      )
    : [];
  const cv = composition
    ? composition.cv
    : audience !== "skills" && publishedDataEnabled()
      ? z.uuid().safeParse(
          (
            await createPublicSupabaseClient().rpc("portfolio_audience_cv", {
              p_audience: audience,
              p_locale: locale,
            })
          ).data,
        ).data
      : null;
  const featured = records.filter(
    (record) => record.kind !== "profile" && record.featured,
  );
  const contact = { en: "Contact", ar: "التواصل", tr: "İletişim" };
  const visual =
    audience === "skills"
      ? null
      : (appearance ?? (await loadPublishedAppearance()));
  const photo = visual?.portrait;
  const motion = appearanceMotion(visual);
  const language = Object.keys(locales).indexOf(locale);
  const empty = {
    en: "No reviewed records have been published here yet.",
    ar: "لا توجد سجلات مراجعة منشورة هنا بعد.",
    tr: "Henüz burada incelenmiş kayıt yayımlanmadı.",
  };
  return (
    <Container
      as={composition ? "div" : "main"}
      id={composition ? undefined : "main"}
      tabIndex={composition ? undefined : -1}
      className="page"
    >
      <PageHeader
        title={portfolioTitles[audience][locale]}
        lead={intro?.summary ?? ""}
      />
      {intro?.title && <p className="prose-lead">{intro.title}</p>}
      {isRichContent(blocks) && <RichContent blocks={blocks} />}
      {approvedLinks.length > 0 && (
        <ul className="record-stack">
          {approvedLinks.map(({ label, url }) => (
            <li key={url}>
              <TextLink href={url}>
                <bdi>{label}</bdi>
              </TextLink>
            </li>
          ))}
        </ul>
      )}
      {cv && (
        <TextLink href={`/api/content-media/${cv}`}>
          {
            { en: "Download CV", ar: "تنزيل السيرة الذاتية", tr: "CV indir" }[
              locale
            ]
          }
        </TextLink>
      )}
      {audience !== "skills" &&
        photo &&
        appearancePortraitVisible(photo, audience) &&
        (photo.appearance === "derivative" ? (
          <PublishedPortrait
            config={photo}
            locale={locale}
            ownerPreview={ownerPreview}
            motion={motion.presets.about}
          />
        ) : (
          <PortraitPlaceholder
            page={audience}
            monogram={visual?.brand.monogram}
            motion={motion.presets.about}
            enabled={motion.enabled}
          />
        ))}
      {!records.length && <p>{empty[locale]}</p>}
      {featured.length > 0 && (
        <section className="page-section" aria-labelledby="portfolio-featured">
          <SectionIntro
            id="portfolio-featured"
            title={
              {
                en: "Featured records",
                ar: "سجلات مميّزة",
                tr: "Öne çıkan kayıtlar",
              }[locale]
            }
          />
          <RecordCards locale={locale} records={featured} headingLevel={3} />
        </section>
      )}
      {kinds.map((kind) => {
        const group = records.filter(
          (record) => record.kind === kind && !record.featured,
        );
        if (!group.length) return null;
        return (
          <section
            key={kind}
            className="page-section"
            aria-labelledby={`portfolio-${kind}`}
          >
            <SectionIntro
              id={`portfolio-${kind}`}
              title={portfolioSections[kind][language]}
            />
            <RecordCards locale={locale} records={group} headingLevel={3} />
          </section>
        );
      })}
      {audience !== "skills" && (
        <div className="hero-actions">
          <TextLink href={localeHref(locale, "/skills")}>
            {portfolioTitles.skills[locale]}
          </TextLink>
          <TextLink href={localeHref(locale, "/contact")}>
            {contact[locale]}
          </TextLink>
        </div>
      )}
    </Container>
  );
}
