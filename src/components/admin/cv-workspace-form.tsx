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
import type { Locale } from "../../lib/locales";
import { AdminFeedback, type AdminAction } from "./form";
import { useWorkspaceSplit } from "./workspace-split";

export function CvWorkspaceForm({
  locale,
  action,
  existing,
  identity,
  steps,
  preview,
  startPreview,
  exportsLink,
}: {
  locale: Locale;
  action: AdminAction;
  existing: boolean;
  identity: ReactNode;
  steps: ReactNode[];
  preview: ReactNode;
  startPreview: boolean;
  exportsLink?: string;
}) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState(startPreview ? "preview" : "editor");
  const split = useWorkspaceSplit(mode === "split");
  const [zoom, setZoom] = useState(100);
  const [dirty, setDirty] = useState(false);
  const [result, run, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  const locked = useRef(false);
  const initial = useRef<string | null>(null);
  const previewPane = useRef<HTMLDivElement>(null);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const saveLabel = existing
    ? t("Save draft", "حفظ المسودة", "Taslağı kaydet")
    : t("Create profile", "إنشاء سيرة", "Profil oluştur");
  const headings = [
    t("Purpose and language", "الغرض واللغة", "Amaç ve dil"),
    t("Template", "القالب", "Şablon"),
    t("Photo and contact", "الصورة والاتصال", "Fotoğraf ve iletişim"),
    t("Content and sections", "المحتوى والأقسام", "İçerik ve bölümler"),
    t("Review and save", "المراجعة والحفظ", "İncele ve kaydet"),
  ];
  const snapshot = (target: HTMLFormElement) =>
    JSON.stringify([...new FormData(target)]);
  useEffect(() => {
    if (form.current) initial.current = snapshot(form.current);
  }, []);
  useEffect(() => {
    if (!pending) locked.current = false;
  }, [pending]);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const shortcut = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.key.toLowerCase() !== "s" ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      if (!pending && !event.repeat && (existing || step === 4))
        form.current?.requestSubmit();
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("keydown", shortcut);
    };
  }, [dirty, existing, pending, step]);
  const invalid = (target: HTMLFormElement, scope?: number) =>
    Array.from(
      target.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >("input, select, textarea"),
    ).find(
      (field) =>
        !field.validity.valid &&
        (scope === undefined ||
          Number(
            field.closest("[data-cv-step]")?.getAttribute("data-cv-step"),
          ) === scope),
    );
  const showInvalid = (
    field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  ) => {
    setMode("editor");
    setStep(
      Number(field.closest("[data-cv-step]")?.getAttribute("data-cv-step")) ||
        0,
    );
    requestAnimationFrame(() => field.reportValidity());
  };
  const go = (next: number) => {
    const field =
      !existing && next > step && form.current
        ? invalid(form.current, step)
        : undefined;
    if (field) showInvalid(field);
    else setStep(next);
  };
  return (
    <form
      ref={form}
      noValidate
      className="cv-pro-layout"
      onInput={() => {
        if (form.current) setDirty(snapshot(form.current) !== initial.current);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const field = invalid(event.currentTarget);
        if (field || locked.current || pending || (!existing && step !== 4)) {
          if (field) showInvalid(field);
          return;
        }
        locked.current = true;
        const data = new FormData(event.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {identity}
      <div className="studio-panel studio-actions cv-pro-toolbar">
        <button
          className="ui-button b3-primary"
          disabled={pending || (!existing && step !== 4)}
          aria-keyshortcuts="Control+S Meta+S"
        >
          {pending ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…") : saveLabel}
        </button>
        {exportsLink && (
          <a className="ui-button ui-button--outline" href={exportsLink}>
            {t("Approved downloads", "التنزيلات المعتمدة", "Onaylı indirmeler")}
          </a>
        )}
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
                : existing
                  ? t("Saved", "محفوظ", "Kaydedildi")
                  : t("New draft", "مسودة جديدة", "Yeni taslak")}
        </span>
        <AdminFeedback result={result} locale={locale} />
      </div>
      {existing && (
        <div
          className="studio-switch cv-pro-controls"
          role="group"
          aria-label={t("Editor view", "عرض المحرر", "Düzenleyici görünümü")}
        >
          {(
            [
              [
                "editor",
                t("Editor only", "المحرر فقط", "Yalnızca düzenleyici"),
              ],
              [
                "preview",
                t("Preview only", "المعاينة فقط", "Yalnızca önizleme"),
              ],
              ["split", t("Split view", "عرض مقسوم", "Bölünmüş görünüm")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="ui-button ui-button--outline"
              aria-pressed={mode === key}
              onClick={() => setMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="cv-pro-panes" data-mode={mode} ref={split}>
        <div className="cv-pro-scroll" hidden={mode === "preview"}>
          <div
            className="studio-switch cv-pro-controls"
            role="group"
            aria-label={t(
              "CV steps",
              "خطوات السيرة الذاتية",
              "Özgeçmiş adımları",
            )}
          >
            {headings.map((heading, index) => (
              <button
                type="button"
                className="ui-button ui-button--outline"
                key={heading}
                aria-pressed={step === index}
                disabled={!existing && index > step + 1}
                onClick={() => go(index)}
              >
                {index + 1}. {heading}
              </button>
            ))}
          </div>
          {!existing && (
            <progress
              value={step + 1}
              max={5}
              aria-label={t(
                "Creation progress",
                "تقدم الإنشاء",
                "Oluşturma ilerlemesi",
              )}
            />
          )}
          <fieldset disabled={pending} className="cv-pro-fields">
            {steps.map((content, index) => (
              <div
                key={index}
                data-cv-step={index}
                className="cv-pro-step"
                hidden={step !== index}
              >
                {content}
              </div>
            ))}
          </fieldset>
          <div className="studio-actions">
            {step > 0 && (
              <button
                type="button"
                className="ui-button ui-button--outline"
                onClick={() => go(step - 1)}
              >
                {t("Previous", "السابق", "Önceki")}
              </button>
            )}
            {step < 4 && (
              <button
                type="button"
                className="ui-button"
                onClick={() => go(step + 1)}
              >
                {t("Next", "التالي", "Sonraki")}
              </button>
            )}
          </div>
        </div>
        <div
          className="cv-pro-scroll"
          hidden={mode === "editor"}
          ref={previewPane}
        >
          <div className="studio-actions">
            <label>
              {t("Preview zoom", "تكبير المعاينة", "Önizleme yakınlaştırma")}
              <select
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
              >
                {[50, 75, 100, 125].map((value) => (
                  <option key={value} value={value}>
                    {value}%
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="ui-button ui-button--outline"
              onClick={() => {
                void previewPane.current
                  ?.requestFullscreen()
                  .catch(() => undefined);
              }}
            >
              {t("Full screen", "ملء الشاشة", "Tam ekran")}
            </button>
          </div>
          <div style={{ zoom: zoom / 100 }}>{preview}</div>
        </div>
      </div>
    </form>
  );
}
