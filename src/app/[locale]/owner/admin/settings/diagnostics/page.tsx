import { z } from "zod";
import { ActivityTime } from "../../../../../../components/admin/activity-time";
import { adminRead } from "../../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../../lib/admin/labels";
import { contactTransport } from "../../../../../../lib/integrations/contact-delivery";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../../lib/owner/pages";
import { readVaultUsage } from "../../../../../../lib/vault/data";
import { formatBytes } from "../../../../../../lib/vault/labels";

const queueSummary = z.array(
  z.object({ last_success: z.iso.datetime({ offset: true }).nullable() }),
);

export default async function Diagnostics({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const [mode, usage, queue] = await Promise.all([
    client.rpc("admin_maintenance"),
    readVaultUsage(client),
    client.rpc("github_review_queue"),
  ]);
  const repositories = queue.error
    ? undefined
    : queueSummary.safeParse(queue.data).data;
  const lastFetch = repositories?.reduce<string | null>(
    (latest, { last_success }) =>
      last_success && (!latest || Date.parse(last_success) > Date.parse(latest))
        ? last_success
        : latest,
    null,
  );
  const delivery = contactTransport();
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const unavailable = t(
    "Result unavailable",
    "النتيجة غير متاحة",
    "Sonuç alınamadı",
  );
  const findings = [
    {
      title: "Supabase",
      body:
        !mode.error && typeof mode.data === "boolean"
          ? t(
              "The protected database check responded.",
              "استجاب فحص قاعدة البيانات المحمي.",
              "Korumalı veritabanı denetimi yanıt verdi.",
            )
          : unavailable,
    },
    {
      title: t(
        "Private Storage inventory",
        "جرد التخزين الخاص",
        "Özel depolama envanteri",
      ),
      body: usage
        ? t("Inventory available", "الجرد متاح", "Envanter kullanılabilir") +
          " · " +
          formatBytes(locale, usage.budgetBytes) +
          " / " +
          formatBytes(locale, usage.hardBytes)
        : unavailable,
    },
    {
      title: "GitHub",
      body: lastFetch ? (
        <>
          {t(
            "Last successful repository fetch",
            "آخر جلب ناجح لمستودع",
            "Son başarılı depo alımı",
          )}{" "}
          <ActivityTime locale={locale} value={lastFetch} />
        </>
      ) : repositories ? (
        t(
          "The review queue has no successful fetch recorded.",
          "لا تتضمن قائمة المراجعة عملية جلب ناجحة مسجلة.",
          "İnceleme kuyruğunda başarılı alım kaydı yok.",
        )
      ) : (
        unavailable
      ),
    },
    {
      title: t("Email replies", "إرسال ردود البريد", "E-posta yanıtları"),
      body: !delivery
        ? t(
            "Delivery configuration is missing.",
            "إعداد الإرسال غير مكتمل.",
            "Teslimat yapılandırması eksik.",
          )
        : delivery.mode === "synthetic"
          ? t(
              "Local test mode uses synthetic delivery.",
              "وضع الاختبار المحلي يستخدم إرسالاً اصطناعياً.",
              "Yerel test modu sentetik teslimat kullanıyor.",
            )
          : t(
              "Delivery is configured. Check individual messages for delivery results.",
              "تم إعداد الإرسال. تظهر نتيجة التسليم في كل رسالة.",
              "Teslimat yapılandırıldı. Sonuçları ilgili iletiden kontrol edin.",
            ),
    },
  ];
  return (
    <>
      <header className="admin-heading">
        <h1>{t("Service diagnostics", "تشخيص الخدمات", "Hizmet tanılama")}</h1>
        <a className="ui-link" href={adminHref(locale, "settings")}>
          {t("Back to settings", "العودة إلى الإعدادات", "Ayarlara dön")}
        </a>
      </header>
      <div className="admin-overview-panels">
        {findings.map(({ title, body }) => (
          <section key={title} className="admin-card">
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
    </>
  );
}
