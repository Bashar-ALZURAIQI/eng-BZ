import { adminRead } from "../../../../../lib/admin/data";
import { AdminForm } from "../../../../../components/admin/form";
import { setAdminMaintenance } from "../../../../../lib/admin/actions";
import { contactTransport } from "../../../../../lib/integrations/contact-delivery";
import {
  adminHref,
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
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const delivery = contactTransport();
  const sections = [
    {
      title: t("Security and account", "الأمان والحساب", "Güvenlik ve hesap"),
      links: [
        [
          ownerPath(locale, "security"),
          t(
            "Sessions and MFA",
            "الجلسات والمصادقة المتعددة",
            "Oturumlar ve MFA",
          ),
        ],
        [
          adminHref(locale, "activity"),
          t("Audit activity", "سجل التدقيق", "Denetim etkinliği"),
        ],
      ],
    },
    {
      title: t(
        "Integrations and services",
        "التكاملات والخدمات",
        "Entegrasyonlar ve hizmetler",
      ),
      status: !delivery
        ? t(
            "Reply delivery is unconfigured.",
            "إرسال الردود غير مهيّأ.",
            "Yanıt teslimatı yapılandırılmamış.",
          )
        : delivery.mode === "synthetic"
          ? t(
              "Reply delivery is in local test mode.",
              "إرسال الردود في وضع الاختبار المحلي.",
              "Yanıt teslimatı yerel test modunda.",
            )
          : t(
              "A reply transport is configured. Delivery is reported per message.",
              "تم إعداد وسيلة لإرسال الردود. تظهر نتيجة التسليم لكل رسالة.",
              "Yanıt taşıyıcısı yapılandırıldı. Teslimat her mesajda ayrı gösterilir.",
            ),
      links: [
        [
          adminHref(locale, "github"),
          t(
            "GitHub sync and review",
            "مزامنة GitHub والمراجعة",
            "GitHub eşitleme ve inceleme",
          ),
        ],
        [
          adminHref(locale, "contact"),
          t(
            "Contact Center and delivery",
            "مركز التواصل والتسليم",
            "İletişim merkezi ve teslimat",
          ),
        ],
      ],
    },
    {
      title: t(
        "Privacy and publication",
        "الخصوصية والنشر",
        "Gizlilik ve yayın",
      ),
      links: [
        [
          adminHref(locale, "seo"),
          t(
            "Metadata and indexing",
            "البيانات الوصفية والفهرسة",
            "Meta veriler ve dizine ekleme",
          ),
        ],
        [
          adminHref(locale, "vault"),
          t(
            "Private Storage and sharing",
            "التخزين الخاص والمشاركة",
            "Özel depolama ve paylaşım",
          ),
        ],
      ],
    },
    {
      title: t(
        "Appearance and usability",
        "المظهر وسهولة الاستخدام",
        "Görünüm ve kullanılabilirlik",
      ),
      links: [
        [
          adminHref(locale, "appearance"),
          t("Appearance and motion", "المظهر والحركة", "Görünüm ve hareket"),
        ],
        [
          adminHref(locale, "portrait"),
          t("Portrait Studio", "استوديو الصورة الشخصية", "Portre stüdyosu"),
        ],
      ],
    },
  ];
  return (
    <>
      <header className="admin-heading">
        <h1>
          {t(
            "System Control Center",
            "مركز التحكم بالنظام",
            "Sistem denetim merkezi",
          )}
        </h1>
        <a className="ui-link" href={adminHref(locale, "settings/diagnostics")}>
          {t(
            "Run service diagnostics",
            "تشغيل تشخيص الخدمات",
            "Hizmet tanılamasını çalıştır",
          )}
        </a>
      </header>
      <nav
        className="admin-overview-panels"
        aria-label={t("Settings areas", "أقسام الإعدادات", "Ayar alanları")}
      >
        {sections.map(({ title, links, status }) => (
          <section key={title} className="admin-card">
            <h2>{title}</h2>
            {status && <p>{status}</p>}
            <ul>
              {links.map(([href, label]) => (
                <li key={href}>
                  <a className="ui-link" href={href}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <section className="admin-card">
        <h2>
          {phrase(
            locale,
            "Editorial maintenance",
            "الصيانة التحريرية",
            "İçerik bakımı",
          )}
        </h2>
        <p role="status">
          {typeof mode.data === "boolean" && !mode.error
            ? t(
                "The database returned the maintenance setting.",
                "أعادت قاعدة البيانات إعداد الصيانة.",
                "Veritabanı bakım ayarını döndürdü.",
              )
            : t(
                "The maintenance check did not return a result.",
                "لم يُعد فحص الصيانة نتيجة.",
                "Bakım denetimi sonuç döndürmedi.",
              )}
        </p>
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
          {futureModules
            .filter(([phase]) => !["08", "09", "10"].includes(phase))
            .map((entry) => (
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
