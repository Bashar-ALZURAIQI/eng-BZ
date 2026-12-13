"use client";

import { useRef, useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

export function ContactReplyFields({ locale }: { locale: Locale }) {
  const [preset, setPreset] = useState("");
  const subject = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const templates: Record<
    string,
    { label: string; subject: string; body: string }
  > = {
    acknowledgement: {
      label: t("Acknowledgement", "تأكيد الاستلام", "Alındı bildirimi"),
      subject: t(
        "Thank you for your inquiry",
        "شكرًا على استفسارك",
        "Mesajınız için teşekkürler",
      ),
      body: t(
        "Thank you for writing. I have received your inquiry and will review it.",
        "شكرًا لتواصلك. وصلني استفسارك وسأراجعه.",
        "Yazdığınız için teşekkürler. Mesajınızı aldım ve inceleyeceğim.",
      ),
    },
    clarification: {
      label: t("Request details", "طلب تفاصيل", "Ayrıntı isteği"),
      subject: t(
        "A follow-up on your inquiry",
        "متابعة استفسارك",
        "Mesajınız hakkında takip",
      ),
      body: t(
        "Thank you for reaching out. Could you share more details about what you need?",
        "شكرًا لتواصلك. هل يمكنك إرسال تفاصيل إضافية حول ما تحتاجه؟",
        "İletişime geçtiğiniz için teşekkürler. İhtiyacınız hakkında daha fazla ayrıntı paylaşabilir misiniz?",
      ),
    },
  };
  function apply() {
    const template = templates[preset];
    if (!template || !subject.current || !body.current) return;
    if (
      (subject.current.value || body.current.value) &&
      !window.confirm(
        t(
          "Replace the current reply draft?",
          "هل تريد استبدال مسودة الرد الحالية؟",
          "Mevcut yanıt taslağı değiştirilsin mi?",
        ),
      )
    )
      return;
    subject.current.value = template.subject;
    body.current.value = template.body;
    subject.current.focus();
  }
  return (
    <>
      <div className="admin-inline">
        <label>
          {t("Reply template", "قالب رد", "Yanıt şablonu")}
          <select
            value={preset}
            onChange={(event) => setPreset(event.target.value)}
          >
            <option value="">
              {t("Choose a template", "اختر قالبًا", "Şablon seçin")}
            </option>
            {Object.entries(templates).map(([key, template]) => (
              <option key={key} value={key}>
                {template.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="ui-button ui-button--outline"
          type="button"
          disabled={!preset}
          onClick={apply}
        >
          {t("Insert template", "إدراج القالب", "Şablonu ekle")}
        </button>
      </div>
      <label>
        {t("Subject", "الموضوع", "Konu")}
        <input ref={subject} name="subject" required maxLength={200} />
      </label>
      <label>
        {t("Message", "الرسالة", "Mesaj")}
        <textarea ref={body} name="body" required maxLength={8000} rows={5} />
      </label>
    </>
  );
}
