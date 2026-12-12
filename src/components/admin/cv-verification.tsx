"use client";

import { useActionState } from "react";
import { phrase } from "../../lib/admin/labels";
import { changeCvVerification } from "../../lib/cv/verification-actions";
import type { Locale } from "../../lib/locales";
import { AdminFeedback } from "./form";

export function CvVerification({
  locale,
  asset,
  archived,
}: {
  locale: Locale;
  asset: string;
  archived: boolean;
}) {
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const [result, action, pending] = useActionState(
    changeCvVerification.bind(null, asset),
    {},
  );
  return (
    <section className="admin-card">
      <h2>
        {t("Document verification", "التحقق من المستند", "Belge doğrulama")}
      </h2>
      <p>
        {t(
          "A code confirms the exact PDF. Creating a new code replaces the previous one.",
          "يؤكد الرمز مطابقة ملف PDF المحدد. إنشاء رمز جديد يلغي الرمز السابق.",
          "Kod, PDF dosyasının birebir eşleştiğini doğrular. Yeni kod öncekinin yerini alır.",
        )}
      </p>
      <form action={action} className="admin-form">
        {!archived && (
          <button type="submit" name="action" value="enable" disabled={pending}>
            {t(
              "Create verification code",
              "إنشاء رمز تحقق",
              "Doğrulama kodu oluştur",
            )}
          </button>
        )}
        <button type="submit" name="action" value="disable" disabled={pending}>
          {t("Disable verification", "إيقاف التحقق", "Doğrulamayı kapat")}
        </button>
        <AdminFeedback locale={locale} result={result} />
        {result.code && (
          <label>
            {t(
              "Copy verification code",
              "انسخ رمز التحقق",
              "Doğrulama kodunu kopyala",
            )}
            <input
              readOnly
              value={result.code}
              dir="ltr"
              onFocus={(event) => event.target.select()}
            />
          </label>
        )}
      </form>
      <a className="ui-link" href={`/${locale}/cv-verify`}>
        {t(
          "Open verification page",
          "فتح صفحة التحقق",
          "Doğrulama sayfasını aç",
        )}
      </a>
    </section>
  );
}
