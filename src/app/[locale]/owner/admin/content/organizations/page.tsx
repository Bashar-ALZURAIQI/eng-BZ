import { randomUUID } from "node:crypto";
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
            {[
              "university",
              "company",
              "community",
              "research_lab",
              "conference",
              "organization",
            ].map((kind) => (
              <option key={kind}>{kind}</option>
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
            {["unverified", "source_derived", "verified"].map((value) => (
              <option key={value}>{value}</option>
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

export default async function Organizations({
  params,
  searchParams,
}: Pick<OwnerPageProps, "params"> & {
  searchParams: Promise<{ q?: string; organization?: string }>;
}) {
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
  return (
    <>
      <header className="admin-heading">
        <h1>{phrase(locale, "Organizations", "المؤسسات", "Kuruluşlar")}</h1>
      </header>
      <details className="admin-card">
        <summary>
          {phrase(
            locale,
            "Create organization",
            "إنشاء مؤسسة",
            "Kuruluş oluştur",
          )}
        </summary>
        <OrganizationForm locale={locale} />
      </details>
      <section className="admin-card">
        <form action={root} method="get" className="admin-form">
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
          <button type="submit" className="ui-button">
            {t("Search", "بحث", "Ara")}
          </button>
        </form>
      </section>
      {selected && (
        <section
          className="admin-card"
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
      {parsed.success ? (
        matching.length === 0 ? (
          <p>
            {t(
              "No matching organizations.",
              "لا توجد مؤسسات مطابقة.",
              "Eşleşen kuruluş yok.",
            )}
          </p>
        ) : (
          matching.map((row) => (
            <details key={row.id} className="admin-card">
              <summary>
                <bdi>{row.name}</bdi>
              </summary>
              <p>
                <a
                  className="ui-link"
                  href={
                    root +
                    "?" +
                    new URLSearchParams({ q: query, organization: row.id })
                  }
                >
                  {t(
                    "View linked records",
                    "عرض السجلات المرتبطة",
                    "Bağlı kayıtları görüntüle",
                  )}
                </a>
              </p>
              <OrganizationForm locale={locale} row={row} />
            </details>
          ))
        )
      ) : (
        <p role="status">
          {phrase(
            locale,
            "Organizations are unavailable.",
            "المؤسسات غير متاحة.",
            "Kuruluşlar kullanılamıyor.",
          )}
        </p>
      )}
    </>
  );
}
