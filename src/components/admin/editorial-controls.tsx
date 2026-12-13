"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { AdminForm, type AdminAction } from "./form";

export const editorialTabs = [
  ["content", "Content", "المحتوى", "İçerik", "content"],
  ["details", "Details", "التفاصيل", "Ayrıntılar", "settings"],
  ["attachments", "Attachments", "المرفقات", "Ekler", "vault"],
  ["preview", "Preview", "المعاينة", "Önizleme", "seo"],
  [
    "review",
    "Review & publishing",
    "المراجعة والنشر",
    "İnceleme ve yayın",
    "published",
  ],
  ["history", "Version history", "سجل الإصدارات", "Sürüm geçmişi", "activity"],
] as const;

export type EditorialTab = (typeof editorialTabs)[number][0];

export function EditorialOperation({
  action,
  locale,
  label,
  confirmation,
  children,
}: {
  action: AdminAction;
  locale: Locale;
  label: string;
  confirmation?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const id = useId();
  if (!confirmation) {
    return (
      <AdminForm action={action} locale={locale} submit={label} secondary>
        {children}
      </AdminForm>
    );
  }
  return (
    <>
      <button
        type="button"
        ref={opener}
        className="ui-button ui-button--outline"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className="record-dialog"
        aria-labelledby={id}
        aria-describedby={id + "-description"}
        onClose={() => opener.current?.focus()}
      >
        <h2 id={id}>{label}</h2>
        <p id={id + "-description"}>{confirmation}</p>
        <button
          type="button"
          className="ui-button ui-button--outline"
          onClick={() => dialog.current?.close()}
        >
          {phrase(locale, "Cancel", "إلغاء", "İptal")}
        </button>
        <AdminForm action={action} locale={locale} submit={label} secondary>
          {children}
        </AdminForm>
      </dialog>
    </>
  );
}

export function EditorialPicker({
  locale,
  title,
  choices,
  selected,
  limit,
  change,
}: {
  locale: Locale;
  title: string;
  choices: readonly { id: string; title: string }[];
  selected: readonly string[];
  limit: number;
  change: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLocaleLowerCase(locale);
  const matches = choices.filter(
    ({ id, title }) =>
      !selected.includes(id) &&
      title.toLocaleLowerCase(locale).includes(needle),
  );
  return (
    <fieldset className="record-picker">
      <legend>{title}</legend>
      {selected.length > 0 && (
        <ul className="record-selection">
          {selected.map((id) => (
            <li key={id}>
              <bdi>
                {choices.find((choice) => choice.id === id)?.title ??
                  phrase(
                    locale,
                    "Unavailable record",
                    "سجل غير متاح",
                    "Kullanılamayan kayıt",
                  )}{" "}
              </bdi>
              <button
                type="button"
                className="ui-button ui-button--outline"
                onClick={() => change(selected.filter((entry) => entry !== id))}
              >
                {phrase(locale, "Remove", "إزالة", "Kaldır")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected.length < limit && (
        <div className="record-fields">
          <label>
            {phrase(locale, "Search by name", "ابحث بالاسم", "Ada göre ara")}
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            {phrase(locale, "Choose a result", "اختر نتيجة", "Bir sonuç seçin")}
            <select
              value=""
              disabled={!matches.length}
              onChange={(event) => change([...selected, event.target.value])}
            >
              <option value="">
                {matches.length
                  ? phrase(locale, "Select", "اختر", "Seçin")
                  : phrase(
                      locale,
                      "No matching choices",
                      "لا توجد خيارات مطابقة",
                      "Eşleşen seçenek yok",
                    )}
              </option>
              {matches.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </fieldset>
  );
}
