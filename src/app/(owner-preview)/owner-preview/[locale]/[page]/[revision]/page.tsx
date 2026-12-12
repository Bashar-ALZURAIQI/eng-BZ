import { AboutPageContent } from "../../../../../../components/public/about-page";
import { AudiencePage } from "../../../../../../components/public/audience-page";
import { HomePageContent } from "../../../../../../components/public/home-page";
import { loadDraftAppearancePreview } from "../../../../../../lib/admin/preview";
import { loadPublishedSeo } from "../../../../../../lib/supabase/publication";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DraftPublicPage({
  params,
}: {
  params: Promise<{ locale: string; page: string; revision: string }>;
}) {
  const { locale: localeInput, page, revision } = await params;
  const preview = await loadDraftAppearancePreview(localeInput, page, revision);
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
