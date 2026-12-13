"use client";

import { useActionState, useId, useRef, useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { AdminFeedback, type AdminAction } from "./form";

export function ContactReplyComposer({
  locale,
  recipient,
  message,
  initialId,
  recordedIds,
  action,
}: {
  locale: Locale;
  recipient: string;
  message: string;
  initialId: string;
  recordedIds: readonly string[];
  action: AdminAction;
}) {
  const [preset, setPreset] = useState("");
  const [language, setLanguage] = useState(locale);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [replyId, setReplyId] = useState(initialId);
  const subjectField = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const submit = useRef<HTMLButtonElement>(null);
  const locked = useRef(false);
  const heading = useId();
  const [attempt, send, pending] = useActionState(
    async (
      state: { id: string; result: Awaited<ReturnType<AdminAction>> },
      data: FormData,
    ) => {
      try {
        const result = await action(state.result, data);
        if (result.state === "saved") {
          setSubject("");
          setBody("");
          setReplyId(crypto.randomUUID());
          dialog.current?.close();
        }
        return { id: String(data.get("replyId")), result };
      } finally {
        locked.current = false;
      }
    },
    { id: "", result: {} },
  );
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const templateText = (en: string, ar: string, tr: string) =>
    phrase(language, en, ar, tr);
  const templates: Record<
    string,
    { label: string; subject: string; body: string }
  > = {
    acknowledgement: {
      label: t("Acknowledgement", "تأكيد الاستلام", "Alındı bildirimi"),
      subject: templateText(
        "Thank you for your inquiry",
        "شكرًا على استفسارك",
        "Mesajınız için teşekkürler",
      ),
      body: templateText(
        "Thank you for writing. I have received your inquiry and will review it.",
        "شكرًا لتواصلك. وصلني استفسارك وسأراجعه.",
        "Yazdığınız için teşekkürler. Mesajınızı aldım ve inceleyeceğim.",
      ),
    },
    clarification: {
      label: t("Request details", "طلب تفاصيل", "Ayrıntı isteği"),
      subject: templateText(
        "A follow-up on your inquiry",
        "متابعة استفسارك",
        "Mesajınız hakkında takip",
      ),
      body: templateText(
        "Thank you for reaching out. Could you share more details about what you need?",
        "شكرًا لتواصلك. هل يمكنك إرسال تفاصيل إضافية حول ما تحتاجه؟",
        "İletişime geçtiğiniz için teşekkürler. İhtiyacınız hakkında daha fazla ayrıntı paylaşabilir misiniz?",
      ),
    },
  };
  function apply() {
    const template = templates[preset];
    if (!template) return;
    if (
      (subject || body) &&
      !window.confirm(
        t(
          "Replace the current reply draft?",
          "هل تريد استبدال مسودة الرد الحالية؟",
          "Mevcut yanıt taslağı değiştirilsin mi?",
        ),
      )
    )
      return;
    setSubject(template.subject);
    setBody(template.body);
    subjectField.current?.focus();
  }
  return (
    <form
      className="admin-form communication-composer"
      action={send}
      onSubmit={(event) => {
        if (pending || locked.current) {
          event.preventDefault();
          return;
        }
        if (!dialog.current?.open) {
          event.preventDefault();
          if (recordedIds.includes(replyId)) setReplyId(crypto.randomUUID());
          dialog.current?.showModal();
          return;
        }
        locked.current = true;
      }}
    >
      <input type="hidden" name="message" value={message} />
      <input type="hidden" name="replyId" value={replyId} />
      <input type="hidden" name="mode" value="send" />
      <p>
        {t("To", "إلى", "Alıcı")} · <bdi dir="ltr">{recipient}</bdi>
      </p>
      <div className="admin-field-grid">
        <label>
          {t("Template language", "لغة القالب", "Şablon dili")}
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value as Locale)}
          >
            <option value="en" lang="en">
              English
            </option>
            <option value="ar" lang="ar">
              العربية
            </option>
            <option value="tr" lang="tr">
              Türkçe
            </option>
          </select>
        </label>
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
        <input
          ref={subjectField}
          name="subject"
          required
          maxLength={200}
          dir="auto"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        />
      </label>
      <label>
        {t("Message", "الرسالة", "Mesaj")}
        <textarea
          name="body"
          required
          maxLength={8000}
          rows={6}
          dir="auto"
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
      </label>
      <button
        ref={submit}
        type="submit"
        className="ui-button"
        disabled={pending}
      >
        {t("Preview reply", "معاينة الرد", "Yanıtı önizle")}
      </button>
      <dialog
        ref={dialog}
        className="record-dialog"
        aria-labelledby={heading}
        onCancel={(event) => {
          if (pending || locked.current) event.preventDefault();
        }}
        onClose={() => submit.current?.focus()}
      >
        <h3 id={heading}>
          {t("Confirm reply", "تأكيد الرد", "Yanıtı onayla")}
        </h3>
        <p>
          {t("To", "إلى", "Alıcı")} · <bdi dir="ltr">{recipient}</bdi>
        </p>
        <strong dir="auto">{subject}</strong>
        <p className="communication-text" dir="auto">
          {body}
        </p>
        <div className="studio-actions">
          <button
            type="button"
            className="ui-button ui-button--outline"
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            {t("Back to editing", "العودة للتحرير", "Düzenlemeye dön")}
          </button>
          <button
            type="submit"
            className="ui-button"
            disabled={pending || recordedIds.includes(replyId)}
          >
            {pending
              ? t("Sending…", "جارٍ الإرسال…", "Gönderiliyor…")
              : t("Send reply", "إرسال الرد", "Yanıtı gönder")}
          </button>
        </div>
        {attempt.id === replyId && (
          <AdminFeedback locale={locale} result={attempt.result} />
        )}
      </dialog>
      <AdminFeedback locale={locale} result={attempt.result} />
    </form>
  );
}
