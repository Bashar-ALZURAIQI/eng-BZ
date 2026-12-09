import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AdminForm } from "../../../../../../components/admin/form";
import { saveOrganization } from "../../../../../../lib/admin/actions";
import { adminRead } from "../../../../../../lib/admin/data";
import {
  visibilityLabels,
  visibilities,
} from "../../../../../../lib/admin/editorial";
import { phrase, rowLabel } from "../../../../../../lib/admin/labels";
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

export default async function Organizations({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const parsed = orgs.safeParse((await client.rpc("admin_organizations")).data);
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
      {parsed.success ? (
        parsed.data.map((row) => (
          <details key={row.id} className="admin-card">
            <summary>
              <bdi>{row.name}</bdi>
            </summary>
            <OrganizationForm locale={locale} row={row} />
          </details>
        ))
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
