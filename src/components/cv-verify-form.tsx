"use client";

import { useActionState } from "react";
import { phrase } from "../lib/admin/labels";
import type { Locale } from "../lib/locales";

async function verify(_previous: string, form: FormData) {
  const code = String(form.get("code") ?? "").trim();
  const file = form.get("pdf");
  if (
    !/^[A-Za-z0-9_-]{43}$/.test(code) ||
    !(file instanceof File) ||
    !file.size ||
    file.size > 20 * 1024 * 1024
  )
    return "invalid";
  try {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await file.arrayBuffer(),
    );
    const checksum = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const response = await fetch("/api/cv-verify", {
      method: "POST",
      cache: "no-store",
      body: `${code}.${checksum}`,
    });
    if (!response.ok) return "unavailable";
    return (await response.json()).valid === true ? "confirmed" : "invalid";
  } catch {
    return "unavailable";
  }
}

export function CvVerifyForm({ locale }: { locale: Locale }) {
  const [result, action, pending] = useActionState(verify, "");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const messages: Record<string, string> = {
    confirmed: t(
      "The PDF matches the approved export.",
      "ملف PDF مطابق للتصدير المعتمد.",
      "PDF, onaylı dışa aktarımla eşleşiyor.",
    ),
    invalid: t(
      "The PDF could not be verified.",
      "تعذّر التحقق من ملف PDF.",
      "PDF doğrulanamadı.",
    ),
    unavailable: t(
      "Verification is unavailable.",
      "خدمة التحقق غير متاحة.",
      "Doğrulama kullanılamıyor.",
    ),
  };
  return (
    <form action={action} className="cv-verify-form">
      <p>
        {t(
          "The browser checks the PDF without uploading the file.",
          "يفحص المتصفح ملف PDF دون رفعه.",
          "Tarayıcı PDF dosyasını yüklemeden kontrol eder.",
        )}
      </p>
      <label>
        {t("Verification code", "رمز التحقق", "Doğrulama kodu")}
        <input
          name="code"
          minLength={43}
          maxLength={43}
          autoComplete="off"
          dir="ltr"
          required
        />
      </label>
      <label>
        {t("PDF file", "ملف PDF", "PDF dosyası")}
        <input name="pdf" type="file" accept=".pdf,application/pdf" required />
      </label>
      <button className="ui-button" type="submit" disabled={pending}>
        {t("Verify PDF", "التحقق من PDF", "PDF’yi doğrula")}
      </button>
      <p role="status">{messages[result] ?? ""}</p>
    </form>
  );
}
