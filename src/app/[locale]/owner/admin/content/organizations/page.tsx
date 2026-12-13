import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { AdminIcon } from "../../../../../../components/admin/admin-icon";
import { ContentCreateDialog } from "../../../../../../components/admin/content-create-dialog";
import "../studio.css";
import { z } from "zod";
import { AdminForm } from "../../../../../../components/admin/form";
import { saveOrganization } from "../../../../../../lib/admin/actions";
import { adminRead } from "../../../../../../lib/admin/data";
import {
  editorialKinds,
  visibilityLabels,
  visibilities,
} from "../../../../../../lib/admin/editorial";
import {
  adminHref,
  phrase,
  rowLabel,
} from "../../../../../../lib/admin/labels";
import type { Locale } from "../../../../../../lib/locales";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../../lib/owner/pages";

const orgs = z.array(
  z.object({
    id: z.uuid(),
    slug: z.string(),
    name: z.string(),
    kind: z.string(),
    url: z.string().nullable(),
    location: z.string().nullable(),
    verification: z.string(),
    visibility: z.enum(visibilities),
    approved: z.boolean(),
    updated_at: z.string(),
  }),
);

const relationshipList = z.object({
  total: z.number().int().nonnegative(),
  records: z.array(
    z.object({
      id: z.uuid(),
      kind: z.string(),
      status: z.string(),
      slug: z.string(),
      title: z.string().nullable(),
      canonical: z.boolean(),
      draft: z.boolean().nullable(),
    }),
  ),
});

const kinds = [
  ["university", "University", "جامعة", "Üniversite", "credentials"],
  ["company", "Company", "شركة", "Şirket", "portfolio"],
  ["community", "Community", "مجتمع", "Topluluk", "contact"],
  [
    "research_lab",
    "Research lab",
    "مختبر أبحاث",
    "Araştırma laboratuvarı",
    "research",
  ],
  ["conference", "Conference", "مؤتمر", "Konferans", "activity"],
  ["organization", "Organization", "مؤسسة", "Kuruluş", "overview"],
] as const;
const verification = [
  ["unverified", "Unverified", "غير متحقق منها", "Doğrulanmamış"],
  ["source_derived", "Source-derived", "مستندة إلى مصدر", "Kaynaktan alınmış"],
  ["verified", "Verified", "متحقق منها", "Doğrulanmış"],
] as const;

function sourceLink(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url
      : null;
  } catch {
    return null;
  }
}

function OrganizationForm({
  locale,
  row,
}: {
  locale: Locale;
  row?: z.infer<typeof orgs>[number];
}) {
  return (
    <AdminForm
      locale={locale}
      action={saveOrganization.bind(null, locale)}
      submit={phrase(
        locale,
        "Save organization",
        "حفظ المؤسسة",
        "Kuruluşu kaydet",
      )}
    >
      <input name="id" type="hidden" value={row?.id ?? randomUUID()} />
      <input
        name="expected"
        type="hidden"
        value={row?.updated_at ?? "1970-01-01T00:00:00Z"}
      />
      <div className="admin-field-grid">
        <label>
          {phrase(locale, "Name", "الاسم", "Ad")}
          <input
            name="name"
            defaultValue={row?.name}
            required
            maxLength={200}
          />
        </label>
        <label>
          {phrase(locale, "URL identifier", "معرّف الرابط", "URL tanımlayıcısı")}
          <input
            name="slug"
            defaultValue={row?.slug}
            dir="ltr"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
        <label>
          {phrase(locale, "Type", "النوع", "Tür")}
          <select name="kind" defaultValue={row?.kind ?? "organization"}>
            {kinds.map(([key, en, ar, tr]) => (
              <option key={key} value={key}>
                {phrase(locale, en, ar, tr)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {phrase(locale, "Location", "الموقع", "Konum")}
          <input name="location" defaultValue={row?.location ?? ""} />
        </label>
        <label>
          {phrase(locale, "Source URL", "رابط المصدر", "Kaynak bağlantısı")}
          <input
            name="url"
            type="url"
            dir="ltr"
            defaultValue={row?.url ?? ""}
          />
        </label>
        <label>
          {phrase(locale, "Verification", "التحقق", "Doğrulama")}
          <select
            name="verification"
            defaultValue={row?.verification ?? "unverified"}
          >
            {verification.map((option) => (
              <option key={option[0]} value={option[0]}>
                {rowLabel(locale, option)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {phrase(locale, "Visibility", "الرؤية", "Görünürlük")}
          <select name="visibility" defaultValue={row?.visibility ?? "private"}>
            {visibilityLabels
              .filter(([key]) => row || key === "private")
              .map((option) => (
                <option key={option[0]} value={option[0]}>
                  {rowLabel(locale, option)}
                </option>
              ))}
          </select>
        </label>
      </div>
      {row && (
        <label>
          <input
            name="approved"
            type="checkbox"
            defaultChecked={row.approved}
          />{" "}
          {phrase(
            locale,
            "Approve visibility",
            "اعتماد الرؤية",
            "Görünürlüğü onayla",
          )}
        </label>
      )}
    </AdminForm>
  );
}

type OrganizationsProps = Pick<OwnerPageProps, "params"> & {
  searchParams: Promise<{ q?: string; organization?: string; create?: string }>;
};

export default async function OrganizationsPage(props: OrganizationsProps) {
  const locale = await ownerLocale(props.params);
  return (
    <Suspense
      fallback={
        <p className="studio-state" role="status">
          {phrase(
            locale,
            "Loading organizations…",
            "جارٍ تحميل المؤسسات…",
            "Kuruluşlar yükleniyor…",
          )}
        </p>
      }
    >
      <Organizations {...props} />
    </Suspense>
  );
}

async function Organizations({ params, searchParams }: OrganizationsProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const parsed = orgs.safeParse((await client.rpc("admin_organizations")).data);
  const input = await searchParams;
  const query = typeof input.q === "string" ? input.q.trim().slice(0, 120) : "";
  const needle = query.toLocaleLowerCase(locale);
  const matching =
    parsed.data?.filter(({ name, location, slug }) =>
      [name, location ?? "", slug].some((field) =>
        field.toLocaleLowerCase(locale).includes(needle),
      ),
    ) ?? [];
  const selected = matching.find(({ id }) => id === input.organization);
  const relationships = selected
    ? relationshipList.safeParse(
        (
          await client.rpc("admin_organization_relationships", {
            p_id: selected.id,
            p_locale: locale,
          })
        ).data,
      ).data
    : null;
  const root = adminHref(locale, "content/organizations");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const create = t("Create organization", "إنشاء مؤسسة", "Kuruluş oluştur");
  const format = new Intl.NumberFormat(locale);
  const unavailable = t("Unavailable", "غير متاح", "Kullanılamıyor");
  const emptyValue = t("Not specified", "غير محدد", "Belirtilmemiş");
  return (
    <div className="editorial-studio">
      <header className="b3-hero">
        <div>
          <h1>{t("Organizations", "المؤسسات", "Kuruluşlar")}</h1>
          <p>
            {t(
              "Manage the organizations linked to your content.",
              "أدر المؤسسات المرتبطة بمحتواك.",
              "İçeriğinize bağlı kuruluşları yönetin.",
            )}
          </p>
        </div>
        <div className="studio-actions">
          <a
            className="ui-button ui-button--outline"
            href={adminHref(locale, "content")}
          >
            <AdminIcon name="content" /> {t("Content", "المحتوى", "İçerik")}
          </a>
          <ContentCreateDialog
            title={create}
            description={t(
              "New organizations start with private visibility.",
              "تبدأ المؤسسات الجديدة برؤية خاصة.",
              "Yeni kuruluşların başlangıç görünürlüğü özeldir.",
            )}
            close={t("Close", "إغلاق", "Kapat")}
            initialOpen={input.create === "1"}
          >
            <OrganizationForm locale={locale} />
          </ContentCreateDialog>
        </div>
      </header>
      <section
        className="studio-panel"
        aria-label={t("Search the directory", "البحث في الدليل", "Dizinde ara")}
      >
        <form
          action={root}
          method="get"
          className="studio-filters studio-directory-search"
        >
          <label>
            {t(
              "Find by name, location or identifier",
              "ابحث بالاسم أو الموقع أو المعرّف",
              "Ad, konum veya kimlikle ara",
            )}
            <input
              name="q"
              type="search"
              maxLength={120}
              defaultValue={query}
            />
          </label>
          <div className="studio-actions">
            <button type="submit" className="ui-button b3-primary">
              {t("Search", "بحث", "Ara")}
            </button>
            {query && (
              <a className="ui-link" href={root}>
                {t("Reset", "إعادة ضبط", "Sıfırla")}
              </a>
            )}
          </div>
        </form>
      </section>
      {selected && (
        <section
          className="studio-panel studio-relationships"
          aria-labelledby="organization-relationships"
        >
          <h2 id="organization-relationships">
            {t("Linked records", "السجلات المرتبطة", "Bağlı kayıtlar")} ·{" "}
            <bdi>{selected.name}</bdi>
          </h2>
          {!relationships ? (
            <p role="status">
              {t(
                "Linked records are unavailable.",
                "السجلات المرتبطة غير متاحة.",
                "Bağlı kayıtlar kullanılamıyor.",
              )}
            </p>
          ) : relationships.total === 0 ? (
            <p>
              {t(
                "No linked records.",
                "لا توجد سجلات مرتبطة.",
                "Bağlı kayıt yok.",
              )}
            </p>
          ) : (
            <>
              {relationships.total > relationships.records.length && (
                <p>
                  {t(
                    "Showing the first 100 linked records.",
                    "تُعرض أول 100 نتيجة مرتبطة.",
                    "İlk 100 bağlı kayıt gösteriliyor.",
                  )}
                </p>
              )}
              <ul className="admin-activity">
                {relationships.records.map((record) => {
                  const kind = editorialKinds.find(
                    ([key]) => key === record.kind,
                  );
                  return (
                    <li key={record.id}>
                      <a
                        className="ui-link"
                        href={adminHref(locale, "content/" + record.id)}
                      >
                        <bdi>{record.title || record.slug}</bdi>
                      </a>
                      {kind && <span>{rowLabel(locale, kind)}</span>}
                      <span>
                        {record.canonical
                          ? t(
                              "Canonical relationship",
                              "ارتباط في السجل الأساسي",
                              "Kanonik bağlantı",
                            )
                          : t(
                              "Draft relationship",
                              "ارتباط في المسودة",
                              "Taslak bağlantısı",
                            )}
                      </span>
                      {record.canonical && record.draft === false && (
                        <span>
                          {t(
                            "Removed in the draft",
                            "أُزيل في المسودة",
                            "Taslakta kaldırıldı",
                          )}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}
      {!parsed.success ? (
        <p className="studio-state" role="status">
          {t(
            "Organizations are unavailable.",
            "المؤسسات غير متاحة.",
            "Kuruluşlar kullanılamıyor.",
          )}{" "}
          <a className="ui-link" href={root}>
            {t("Try again", "حاول مجددًا", "Tekrar deneyin")}
          </a>
        </p>
      ) : !matching.length ? (
        <section className="studio-state">
          <AdminIcon name={query ? "seo" : "portfolio"} />
          <h2>
            {query
              ? t(
                  "No matching organizations.",
                  "لا توجد مؤسسات مطابقة.",
                  "Eşleşen kuruluş yok.",
                )
              : t(
                  "No organizations yet.",
                  "لا توجد مؤسسات بعد.",
                  "Henüz kuruluş yok.",
                )}
          </h2>
          <a className="ui-link" href={query ? root : root + "?create=1"}>
            {query
              ? t("Reset search", "إعادة ضبط البحث", "Aramayı sıfırla")
              : create}
          </a>
        </section>
      ) : (
        <>
          <p className="studio-count">
            {t(
              "Organizations shown",
              "المؤسسات المعروضة",
              "Gösterilen kuruluşlar",
            )}{" "}
            · <bdi>{format.format(matching.length)}</bdi>
          </p>
          <ul className="studio-grid">
            {matching.map((row) => {
              const kind = kinds.find(([key]) => key === row.kind);
              const check = verification.find(
                ([key]) => key === row.verification,
              );
              const source = sourceLink(row.url);
              return (
                <li className="studio-panel studio-card" key={row.id}>
                  <div className="studio-kind">
                    <AdminIcon name={kind?.[4] ?? "overview"} />
                    {kind ? t(kind[1], kind[2], kind[3]) : unavailable}
                  </div>
                  <h2>
                    <bdi>{row.name}</bdi>
                  </h2>
                  <div className="studio-actions">
                    <span
                      className="studio-badge"
                      data-tone={
                        row.verification === "verified" ? "success" : "gold"
                      }
                    >
                      <AdminIcon
                        name={
                          row.verification === "verified"
                            ? "ready"
                            : "pendingReview"
                        }
                      />
                      {check ? rowLabel(locale, check) : unavailable}
                    </span>
                    <span className="studio-badge" data-tone="info">
                      <AdminIcon name="security" />
                      {rowLabel(
                        locale,
                        visibilityLabels.find(
                          ([key]) => key === row.visibility,
                        )!,
                      )}
                    </span>
                  </div>
                  <dl className="studio-facts">
                    <div>
                      <dt>{t("Location", "الموقع", "Konum")}</dt>
                      <dd>
                        <bdi>{row.location || emptyValue}</bdi>
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Source", "المصدر", "Kaynak")}</dt>
                      <dd>
                        {source ? (
                          <a
                            className="ui-link"
                            href={source.href}
                            rel="noreferrer"
                          >
                            <bdi>{source.hostname}</bdi>
                          </a>
                        ) : row.url ? (
                          unavailable
                        ) : (
                          emptyValue
                        )}
                      </dd>
                    </div>
                  </dl>
                  <a
                    className="ui-link"
                    href={
                      root +
                      "?" +
                      new URLSearchParams({ q: query, organization: row.id }) +
                      "#organization-relationships"
                    }
                  >
                    {t(
                      "View linked records",
                      "عرض السجلات المرتبطة",
                      "Bağlı kayıtları görüntüle",
                    )}
                  </a>
                  <details className="studio-edit">
                    <summary>
                      {t(
                        "Edit organization",
                        "تحرير المؤسسة",
                        "Kuruluşu düzenle",
                      )}
                    </summary>
                    <OrganizationForm locale={locale} row={row} />
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
