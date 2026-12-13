"use client";

import { useRef, useState, useTransition } from "react";
import { phrase } from "../../lib/admin/labels";
import { suggestCvWording } from "../../lib/cv/wording-actions";
import type { Locale } from "../../lib/locales";

export function CvSummaryEditor({
  locale,
  initial,
}: {
  locale: Locale;
  initial?: string;
}) {
  const [draft, setDraft] = useState(initial ?? "");
  const [proposal, setProposal] = useState<{
    source: string;
    text: string;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  function requestSuggestion() {
    const language = field.current?.form?.elements.namedItem("locale");
    const source = draft;
    setMessage("");
    setProposal(null);
    startTransition(async () => {
      const suggestion = await suggestCvWording(
        language instanceof HTMLSelectElement ? language.value : locale,
        source,
      );
      if (suggestion && suggestion !== source)
        setProposal({ source, text: suggestion });
      else
        setMessage(
          t(
            "No wording change was suggested.",
            "لم يُقترح تعديل على الصياغة.",
            "Bir metin değişikliği önerilmedi.",
          ),
        );
    });
  }
  return (
    <div>
      <label>
        {t("Professional summary", "الملخص المهني", "Mesleki özet")}
        <textarea
          name="summary"
          dir="auto"
          maxLength={4000}
          ref={field}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setMessage("");
          }}
        />
      </label>
      <button
        type="button"
        onClick={requestSuggestion}
        disabled={pending || !draft.trim()}
      >
        {t("Suggest wording", "اقتراح صياغة", "Metin öner")}
      </button>
      {proposal?.source === draft && (
        <>
          <dl className="admin-field-grid">
            <div>
              <dt>{t("Original text", "النص الأصلي", "Özgün metin")}</dt>
              <dd dir="auto">{proposal.source}</dd>
            </div>
            <div>
              <dt>{t("Proposed text", "النص المقترح", "Önerilen metin")}</dt>
              <dd dir="auto">{proposal.text}</dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => {
              setDraft(proposal.text);
              setProposal(null);
              requestAnimationFrame(() =>
                field.current?.dispatchEvent(
                  new Event("input", { bubbles: true }),
                ),
              );
            }}
          >
            {t("Use suggestion", "استخدام الاقتراح", "Öneriyi kullan")}
          </button>
          <button type="button" onClick={() => setProposal(null)}>
            {t("Dismiss", "تجاهل", "Kapat")}
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
