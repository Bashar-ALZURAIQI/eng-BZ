"use client";

import { useActionState } from "react";
import type { Locale } from "../../lib/locales";
import { phrase } from "../../lib/admin/labels";
import { submitInquiry } from "../../lib/integrations/contact-action";

export function ContactForm({
  locale,
  requestId,
}: {
  locale: Locale;
  requestId: string;
}) {
  const [result, action, pending] = useActionState(
    submitInquiry.bind(null, locale),
    {},
  );
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const categories = {
    professional: t(
      "Professional opportunities",
      "الفرص المهنية",
      "Mesleki fırsatlar",
    ),
    employment: t("Employment and internships", "العمل والتدريب", "İş ve staj"),
    research: t("Research", "البحث", "Araştırma"),
    academic_collaboration: t(
      "Academic collaboration",
      "التعاون الأكاديمي",
      "Akademik iş birliği",
    ),
    project_collaboration: t(
      "Project collaboration",
      "التعاون في المشاريع",
      "Proje iş birliği",
    ),
    general: t("General inquiries", "استفسارات عامة", "Genel sorular"),
  };
  const feedback = {
    accepted: t(
      "Your inquiry was received.",
      "استلمنا استفسارك.",
      "Mesajınız alındı.",
    ),
    invalid: t(
      "Check the inquiry fields.",
      "راجع حقول الاستفسار.",
      "Mesaj alanlarını kontrol edin.",
    ),
    limited: t(
      "Please try again later.",
      "حاول مجددًا لاحقًا.",
      "Daha sonra tekrar deneyin.",
    ),
    unavailable: t(
      "The form is unavailable. Use the email link below.",
      "النموذج غير متاح. استخدم رابط البريد أدناه.",
      "Form kullanılamıyor. Aşağıdaki e-posta bağlantısını kullanın.",
    ),
  };
  if (result.state === "accepted")
    return <p role="status">{feedback.accepted}</p>;
  return (
    <form action={action} className="contact-form">
      <input type="hidden" name="requestId" value={requestId} />
      <div hidden>
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label>
        {t("Category", "الفئة", "Kategori")}
        <select name="category" required defaultValue="">
          <option value="" />
          {Object.entries(categories).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Name", "الاسم", "Ad")}
        <input name="name" required maxLength={120} autoComplete="name" />
      </label>
      <label>
        {t("Email", "البريد الإلكتروني", "E-posta")}
        <input
          type="email"
          name="email"
          required
          maxLength={254}
          autoComplete="email"
          dir="ltr"
        />
      </label>
      <label>
        {t("Subject", "الموضوع", "Konu")}
        <input name="subject" required maxLength={200} />
      </label>
      <label>
        {t("Message", "الرسالة", "Mesaj")}
        <textarea name="message" rows={6} required maxLength={8000} />
      </label>
      <button type="submit" className="ui-button" disabled={pending}>
        {t("Send inquiry", "إرسال الاستفسار", "Mesajı gönder")}
      </button>
      {result.state && <p role="status">{feedback[result.state]}</p>}
    </form>
  );
}
