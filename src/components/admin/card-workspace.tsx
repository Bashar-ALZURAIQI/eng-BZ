"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { phrase } from "../../lib/admin/labels";
import { locales, type Locale } from "../../lib/locales";
import { AdminFeedback, type AdminAction } from "./form";
import { useWorkspaceSplit } from "./workspace-split";

export function CardWorkspace({
  locale,
  action,
  status,
  initialTab,
  editable,
  saved,
  fields,
  preview,
  sharing,
  versions,
}: {
  locale: Locale;
  action: AdminAction;
  status: string;
  initialTab: number;
  editable: boolean;
  saved: boolean;
  fields: ReactNode[];
  preview: ReactNode;
  sharing: ReactNode;
  versions: ReactNode;
}) {
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const tabs = [
    t("Design and templates", "التصميم والقوالب", "Tasarım ve şablonlar"),
    t("Information and layout", "المعلومات والترتيب", "Bilgi ve düzen"),
    t("Personal photograph", "الصورة الشخصية", "Profil fotoğrafı"),
    t("Languages and translations", "اللغات والترجمات", "Diller ve çeviriler"),
    t("Sharing and downloads", "المشاركة والتنزيلات", "Paylaşım ve indirmeler"),
    t("Publishing and versions", "النشر والإصدارات", "Yayın ve sürümler"),
  ];
  const [tab, setTab] = useState(initialTab);
  const [mode, setMode] = useState("split");
  const split = useWorkspaceSplit(mode === "split" && tab < 4);
  const [mobile, setMobile] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [result, run, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  const submitting = useRef(false);
  const initial = useRef("");
  const snapshot = (element: HTMLFormElement) =>
    JSON.stringify([...new FormData(element)]);
  useEffect(() => {
    if (form.current) initial.current = snapshot(form.current);
  }, []);
  useEffect(() => {
    if (!pending) submitting.current = false;
  }, [pending]);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (dirty && !submitting.current) event.preventDefault();
    };
    const shortcut = (event: KeyboardEvent) => {
      if (
        !editable ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.key.toLowerCase() !== "s" ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      if (!event.repeat) form.current?.requestSubmit();
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("keydown", shortcut);
    };
  }, [dirty, editable]);
  return (
    <section className="card-studio-workspace">
      <div className="studio-panel studio-actions card-studio-toolbar">
        <button
          className="ui-button b3-primary"
          type="submit"
          form="card-draft"
          disabled={pending || !editable}
          aria-keyshortcuts="Control+S Meta+S"
        >
          {t(
            "Save draft and preview",
            "حفظ المسودة ومعاينتها",
            "Taslağı kaydet ve önizle",
          )}
        </button>
        <span className="studio-badge">{status}</span>
        {editable && (
          <span role="status">
            {pending
              ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
              : result.state
                ? t("Save failed", "فشل الحفظ", "Kayıt başarısız")
                : dirty
                  ? t(
                      "Unsaved changes",
                      "تغييرات غير محفوظة",
                      "Kaydedilmemiş değişiklikler",
                    )
                  : saved
                    ? t("Saved", "محفوظ", "Kaydedildi")
                    : t(
                        "No unsaved changes",
                        "لا تغييرات غير محفوظة",
                        "Kaydedilmemiş değişiklik yok",
                      )}
          </span>
        )}
        <AdminFeedback result={result} locale={locale} />
      </div>
      <nav
        className="studio-switch card-studio-tabs"
        aria-label={t("Studio sections", "أقسام الاستوديو", "Stüdyo bölümleri")}
      >
        {tabs.map((label, index) => (
          <button
            key={label}
            type="button"
            className="ui-button ui-button--outline"
            aria-pressed={tab === index}
            onClick={() => setTab(index)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div
        className="studio-switch"
        role="group"
        aria-label={t(
          "Workspace view",
          "عرض مساحة العمل",
          "Çalışma alanı görünümü",
        )}
        hidden={tab >= 4}
      >
        {[
          ["editor", t("Editor only", "المحرر فقط", "Yalnız düzenleyici")],
          ["preview", t("Preview only", "المعاينة فقط", "Yalnız önizleme")],
          ["split", t("Split view", "عرض مقسوم", "Bölünmüş görünüm")],
        ].map(([key, label]) => (
          <button
            className="ui-button ui-button--outline"
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="card-studio-panes"
        data-mode={mode}
        hidden={tab >= 4}
        ref={split}
      >
        <form
          ref={form}
          id="card-draft"
          className="studio-panel card-studio-scroll"
          hidden={mode === "preview"}
          noValidate
          onInput={() => {
            if (form.current)
              setDirty(snapshot(form.current) !== initial.current);
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!editable || pending || submitting.current) return;
            const invalid = Array.from(
              event.currentTarget.querySelectorAll<
                HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
              >("input,select,textarea"),
            ).find((field) => !field.validity.valid);
            if (invalid) {
              setMode("editor");
              setTab(
                Number(
                  invalid.closest<HTMLElement>("[data-card-section]")?.dataset
                    .cardSection ?? 0,
                ),
              );
              requestAnimationFrame(() => invalid.reportValidity());
              return;
            }
            const data = new FormData(event.currentTarget);
            submitting.current = true;
            startTransition(() => run(data));
          }}
        >
          <fieldset
            disabled={pending || !editable}
            className="card-studio-fields"
          >
            {fields.map((field, index) => (
              <div key={index} data-card-section={index} hidden={tab !== index}>
                {field}
              </div>
            ))}
          </fieldset>
        </form>
        <section
          className="studio-panel card-studio-scroll"
          hidden={mode === "editor"}
          aria-label={t("Card preview", "معاينة البطاقة", "Kart önizlemesi")}
        >
          <div
            className="studio-switch"
            role="group"
            aria-label={t("Preview device", "جهاز المعاينة", "Önizleme cihazı")}
          >
            <button
              type="button"
              className="ui-button ui-button--outline"
              aria-pressed={!mobile}
              onClick={() => setMobile(false)}
            >
              {t("Desktop", "الحاسوب", "Masaüstü")}
            </button>
            <button
              type="button"
              className="ui-button ui-button--outline"
              aria-pressed={mobile}
              onClick={() => setMobile(true)}
            >
              {t("Mobile", "الهاتف", "Telefon")}
            </button>
          </div>
          <div className="card-studio-preview" data-mobile={mobile}>
            {preview}
          </div>
        </section>
      </div>
      <section className="studio-panel" hidden={tab !== 4}>
        {sharing}
      </section>
      <section
        className="studio-panel"
        hidden={tab !== 5}
        onClickCapture={(event) => {
          if (
            dirty &&
            event.target instanceof Element &&
            event.target.closest("a,button") &&
            !window.confirm(
              t(
                "Leave the unsaved changes and continue?",
                "هل تريد متابعة الإجراء مع ترك التغييرات غير المحفوظة؟",
                "Kaydedilmemiş değişiklikleri bırakıp devam edilsin mi?",
              ),
            )
          ) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {versions}
      </section>
    </section>
  );
}

export function CardTranslations({
  labels,
  values,
  locale,
}: {
  labels: Record<"title" | "organization" | "bio", string>;
  values: Partial<
    Record<Locale, Partial<Record<"title" | "organization" | "bio", string>>>
  >;
  locale: Locale;
}) {
  const [language, setLanguage] = useState(locale);
  const [translations, setTranslations] = useState(values);
  const keys = ["title", "organization", "bio"] as const;
  return (
    <>
      <div
        className="studio-switch"
        role="group"
        aria-label={phrase(
          locale,
          "Translation language",
          "لغة الترجمة",
          "Çeviri dili",
        )}
      >
        {(Object.keys(locales) as Locale[]).map((lang) => (
          <button
            className="ui-button ui-button--outline"
            key={lang}
            type="button"
            aria-pressed={language === lang}
            onClick={() => setLanguage(lang)}
          >
            {locales[lang].label} ·{" "}
            {keys.filter((key) => translations[lang]?.[key]?.trim()).length}/
            {keys.length}
          </button>
        ))}
      </div>
      {(Object.keys(locales) as Locale[]).map((lang) => (
        <fieldset
          key={lang}
          lang={lang}
          dir={locales[lang].direction}
          hidden={lang !== language}
        >
          <legend>{locales[lang].label}</legend>
          {keys.map((field) => (
            <label key={field}>
              {labels[field]}
              <textarea
                name={`${lang}-${field}`}
                rows={field === "bio" ? 3 : 1}
                maxLength={field === "bio" ? 800 : 180}
                value={translations[lang]?.[field] ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setTranslations((previous) => ({
                    ...previous,
                    [lang]: { ...previous[lang], [field]: value },
                  }));
                }}
              />
            </label>
          ))}
        </fieldset>
      ))}
    </>
  );
}
