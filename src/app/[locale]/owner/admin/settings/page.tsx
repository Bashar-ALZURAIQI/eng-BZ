import { adminRead } from "../../../../../lib/admin/data";
import { AdminForm } from "../../../../../components/admin/form";
import { setAdminMaintenance } from "../../../../../lib/admin/actions";
import {
  futureModules,
  phrase,
  rowLabel,
} from "../../../../../lib/admin/labels";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";
import { ownerPath } from "../../../../../lib/owner/policy";

export default async function SettingsPage({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const mode = await client.rpc("admin_maintenance");
  return (
    <>
      <header className="admin-heading">
        <h1>{phrase(locale, "Settings", "الإعدادات", "Ayarlar")}</h1>
      </header>
      <section className="admin-card">
        <h2>
          {phrase(locale, "Owner access", "صلاحية المالك", "Sahip erişimi")}
        </h2>
        <a className="ui-link" href={ownerPath(locale, "security")}>
          {phrase(locale, "Security Center", "مركز الأمان", "Güvenlik Merkezi")}
        </a>
      </section>
      <section className="admin-card">
        <h2>
          {phrase(
            locale,
            "Editorial maintenance",
            "الصيانة التحريرية",
            "İçerik bakımı",
          )}
        </h2>
        <p>
          {phrase(
            locale,
            "Pause editorial changes while keeping the public site and owner access available.",
            "أوقف التغييرات التحريرية مؤقتًا مع إبقاء الموقع ودخول المالك متاحَين.",
            "Site ve sahip erişimi açık kalırken içerik değişikliklerini duraklatın.",
          )}
        </p>
        {typeof mode.data === "boolean" ? (
          <AdminForm
            action={setAdminMaintenance.bind(null, locale)}
            locale={locale}
            submit={
              mode.data
                ? phrase(
                    locale,
                    "Resume changes",
                    "استئناف التعديلات",
                    "Düzenlemeleri sürdür",
                  )
                : phrase(
                    locale,
                    "Pause changes",
                    "إيقاف التعديلات مؤقتًا",
                    "Düzenlemeleri duraklat",
                  )
            }
          >
            <input type="hidden" name="before" value={String(mode.data)} />
            <p>
              {mode.data
                ? phrase(
                    locale,
                    "Editing paused",
                    "التعديل متوقف مؤقتًا",
                    "Düzenleme duraklatıldı",
                  )
                : phrase(
                    locale,
                    "Editing available",
                    "التعديل متاح",
                    "Düzenleme açık",
                  )}
            </p>
          </AdminForm>
        ) : (
          <p role="status">
            {phrase(
              locale,
              "Maintenance status is unavailable.",
              "حالة الصيانة غير متاحة.",
              "Bakım durumu kullanılamıyor.",
            )}
          </p>
        )}
      </section>
      <section className="admin-card">
        <h2>
          {phrase(
            locale,
            "Scheduled modules",
            "الوحدات المجدولة",
            "Planlanan modüller",
          )}
        </h2>
        <ul className="admin-activity">
          {futureModules.map((entry) => (
            <li key={entry[0]}>
              <strong>{rowLabel(locale, entry)}</strong>
              <span>
                {phrase(locale, "Phase", "المرحلة", "Aşama")}{" "}
                <bdi>{entry[0]}</bdi>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
