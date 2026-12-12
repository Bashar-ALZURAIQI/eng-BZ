import { AboutPageContent } from "../../../../../../components/public/about-page";
import { AudiencePage } from "../../../../../../components/public/audience-page";
import { HomePageContent } from "../../../../../../components/public/home-page";
import { loadDraftAppearancePreview } from "../../../../../../lib/admin/preview";
import { loadPublishedSeo } from "../../../../../../lib/supabase/publication";
import { BusinessCard } from "../../../../../../components/public/business-card";
import { Container } from "../../../../../../components/ui";
import { loadBusinessCard } from "../../../../../../lib/content/business-card-data";
import { phrase } from "../../../../../../lib/admin/labels";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DraftPublicPage({
  params,
}: {
  params: Promise<{ locale: string; page: string; revision: string }>;
}) {
  const { locale: localeInput, page, revision } = await params;
  const preview = await loadDraftAppearancePreview(localeInput, page, revision);
  if (preview.page === "card") {
    const card = await loadBusinessCard(preview.locale);
    return (
      <Container as="main" id="main" tabIndex={-1} className="page">
        {card ? (
          <BusinessCard
            card={card}
            locale={preview.locale}
            preview
            appearanceDraft={preview.appearance}
          />
        ) : (
          <p>
            {phrase(
              preview.locale,
              "Publish a card to preview its portrait.",
              "انشر بطاقة لمعاينة صورتها.",
              "Portresini önizlemek için bir kart yayımlayın.",
            )}
          </p>
        )}
      </Container>
    );
  }
  if (preview.page === "professional" || preview.page === "academic")
    return (
      <AudiencePage
        locale={preview.locale}
        audience={preview.page}
        appearance={preview.appearance}
        ownerPreview
      />
    );
  if (preview.page === "about")
    return (
      <AboutPageContent
        locale={preview.locale}
        appearance={preview.appearance}
        ownerPreview
      />
    );
  const seo = await loadPublishedSeo();
  return (
    <HomePageContent
      locale={preview.locale}
      appearance={preview.appearance}
      seo={seo}
      ownerPreview
    />
  );
}
