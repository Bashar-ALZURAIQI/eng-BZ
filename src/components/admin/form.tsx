"use client";

import { useActionState, type ReactNode } from "react";
import type { AdminResult } from "../../lib/admin/actions";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

export type AdminAction = (
  previous: AdminResult,
  input: FormData,
) => Promise<AdminResult>;

export function AdminFeedback({
  locale,
  result,
}: {
  locale: Locale;
  result: AdminResult;
}) {
  const feedback = {
    invalid: phrase(
      locale,
      "Check the fields, approvals or selected references.",
      "راجع الحقول والمراجعات والمراجع المختارة.",
      "Alanları, onayları veya seçilen başvuruları kontrol edin.",
    ),
    conflict: phrase(
      locale,
      "The record changed. Reload before saving again.",
      "تغيّر السجل. أعد تحميله قبل الحفظ مجددًا.",
      "Kayıt değişti. Kaydetmeden önce sayfayı yenileyin.",
    ),
    unavailable: phrase(
      locale,
      "The service is temporarily unavailable.",
      "الخدمة غير متاحة مؤقتًا.",
      "Hizmet geçici olarak kullanılamıyor.",
    ),
    blocked: phrase(
      locale,
      "The request could not be authorized.",
      "تعذّر تفويض الطلب.",
      "İstek yetkilendirilemedi.",
    ),
    saved: phrase(
      locale,
      "Changes saved.",
      "حُفظت التغييرات.",
      "Değişiklikler kaydedildi.",
    ),
  };
  return result.state ? (
    <p className="admin-feedback" role="status">
      {feedback[result.state]}
    </p>
  ) : null;
}

export function AdminForm({
  action,
  locale,
  children,
  submit,
  secondary = false,
  sticky = false,
}: {
  action: AdminAction;
  locale: Locale;
  children?: ReactNode;
  submit: string;
  secondary?: boolean;
  sticky?: boolean;
}) {
  const [result, run, pending] = useActionState(action, {});
  const controls = (
    <>
      <button
        className={`ui-button${secondary ? " ui-button--outline" : ""}`}
        disabled={pending}
      >
        {pending
          ? phrase(locale, "Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
          : submit}
      </button>
      <AdminFeedback locale={locale} result={result} />
    </>
  );
  return (
    <form action={run} className="admin-form">
      {children}
      {sticky ? <div className="admin-save-bar">{controls}</div> : controls}
    </form>
  );
}
