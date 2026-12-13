"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { RichContent } from "../rich-content";
import {
  domainFields,
  editorLocales,
  editorialKinds,
  emptyTranslation,
  visibilityLabels,
  type AdminRecord,
  type AdminReferences,
  type AttachmentReferences,
} from "../../lib/admin/editorial";
import { adminHref, phrase, rowLabel } from "../../lib/admin/labels";
import { locales, type Locale } from "../../lib/locales";
import { AdminFeedback, type AdminAction } from "./form";
import { AdminIcon } from "./admin-icon";
import { BlockEditor } from "./block-editor";
import {
  editorialTabs,
  EditorialOperation,
  EditorialPicker,
  type EditorialTab,
} from "./editorial-controls";
import { editorialValue, snapshotTitles } from "./editorial-labels";

type EditorProps = {
  record: AdminRecord;
  references: AdminReferences;
  attachmentReferences: AttachmentReferences;
  relatedChoices: readonly { id: string; title: string }[];
  locale: Locale;
  action: AdminAction;
  committed: boolean;
};

export function RecordEditor(props: EditorProps) {
  const [language, setLanguage] = useState<Locale>(props.locale);
  const [tab, setTab] = useState<EditorialTab>("content");

  return (
    <DraftWorkspace
      key={props.record.item.updated_at}
      {...props}
      language={language}
      setLanguage={setLanguage}
      tab={tab}
      setTab={setTab}
    />
  );
}

function DraftWorkspace({
  record,
  references,
  attachmentReferences,
  relatedChoices,
  locale,
  action,
  committed,
  tab,
  setTab,
  language,
  setLanguage,
}: EditorProps & {
  tab: EditorialTab;
  setTab: (tab: EditorialTab) => void;
  language: Locale;
  setLanguage: (language: Locale) => void;
}) {
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const [assetQuery, setAssetQuery] = useState("");
  const [metadata, setMetadata] = useState({
    ...record.metadata,
    fields: Object.fromEntries(
      domainFields[record.item.kind].map((field) => [
        field.name,
        field.type === "flag"
          ? record.metadata.fields[field.name] === true
          : String(
              record.metadata.fields[field.name] ?? field.defaultValue ?? "",
            ),
      ]),
    ),
  });
  const [versions, setVersions] = useState({
    en: record.translations.en ?? emptyTranslation,
    ar: record.translations.ar ?? emptyTranslation,
    tr: record.translations.tr ?? emptyTranslation,
  });
  const draft = JSON.stringify({ metadata, translations: versions });
  const [initialDraft] = useState(draft);
  const dirty = draft !== initialDraft;
  const locked = useRef(false);
  const saveForm = useRef<HTMLFormElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [attempt, save, pending] = useActionState(
    async (
      _previous: { result: Awaited<ReturnType<AdminAction>>; draft: string },
      data: FormData,
    ) => {
      try {
        const result = await action({}, data);
        return { result, draft: String(data.get("draft")) };
      } finally {
        locked.current = false;
      }
    },
    { result: {}, draft: "" },
  );
  const disabled = record.item.status === "archived";
  const attachments = metadata.attachments ?? [];
  const availableAssets = attachmentReferences.filter(
    (asset) =>
      !attachments.some(({ id }) => id === asset.id) &&
      (asset.original_filename ?? asset.id)
        .toLocaleLowerCase(locale)
        .includes(assetQuery.trim().toLocaleLowerCase(locale)),
  );
  const version = versions[language];
  const saved = record.translations[language];
  const failed = Boolean(
    attempt.result.state &&
    attempt.result.state !== "saved" &&
    attempt.draft === draft,
  );
  const setVersion = (next: typeof version) =>
    setVersions({ ...versions, [language]: next });
  const updateAttachments = (next: typeof attachments) =>
    setMetadata({ ...metadata, attachments: next });
  const kindLabel = rowLabel(
    locale,
    editorialKinds.find(([key]) => key === record.item.kind)!,
  );
  const visibilityLabel = (value: typeof metadata.visibility) =>
    rowLabel(
      locale,
      visibilityLabels.find(([key]) => key === value)!,
    );
  const warnMessage = t(
    "Leave without saving your draft changes?",
    "هل تريد المغادرة دون حفظ تعديلات المسودة؟",
    "Taslak değişikliklerini kaydetmeden ayrılsın mı?",
  );

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== "s" ||
        disabled ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      if (dirty && !pending && !event.repeat) saveForm.current?.requestSubmit();
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [dirty, disabled, pending]);

  useEffect(() => {
    if (!dirty) return;
    let approvedNavigation = 0;
    const warn = (event: BeforeUnloadEvent) => {
      if (Date.now() < approvedNavigation) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const guard = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest("a[href]");
      if (
        !(link instanceof HTMLAnchorElement) ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      )
        return;
      const destination = new URL(link.href);
      if (
        destination.origin === location.origin &&
        destination.pathname === location.pathname &&
        destination.search === location.search &&
        destination.hash
      )
        return;
      if (!window.confirm(warnMessage)) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        approvedNavigation = Date.now() + 1500;
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty, warnMessage]);

  const selectTab = (value: EditorialTab) => {
    setTab(value);
    if (panel.current) panel.current.scrollTop = 0;
  };

  const confirmations = {
    publish: t(
      "Publish the reviewed revision under the selected visibility.",
      "سينشر الإصدار المراجع وفق إعداد الرؤية المختار.",
      "İncelenen sürüm seçili görünürlükle yayımlanacak.",
    ),
    withdraw: t(
      "Remove the published revision from public access.",
      "سيُسحب الإصدار المنشور من الوصول العام.",
      "Yayımlanan sürüm genel erişimden kaldırılacak.",
    ),
    archive: t(
      "Archive this record and remove it from public access.",
      "سيؤرشف السجل ويُسحب من الوصول العام.",
      "Kayıt arşivlenecek ve genel erişimden kaldırılacak.",
    ),
    restore: t(
      "Return this record to drafts for further review.",
      "سيعود السجل إلى المسودات للمراجعة.",
      "Kayıt yeniden incelenmek üzere taslaklara dönecek.",
    ),
    restore_version: t(
      "Create a new draft from this version. Any currently published revision stays in place.",
      "سيُنشأ من هذا الإصدار مسودة جديدة. يبقى أي إصدار منشور حاليًا متاحًا.",
      "Bu sürümden yeni bir taslak oluşturulacak. Varsa yayımlanmış sürüm yerinde kalacak.",
    ),
  };
  const operation = (
    key: keyof typeof confirmations | "review",
    label: string,
    revision = record.revision,
  ) => (
    <EditorialOperation
      action={action}
      locale={locale}
      label={label}
      confirmation={key === "review" ? undefined : confirmations[key]}
    >
      <input type="hidden" name="action" value={key} />
      <input type="hidden" name="expected" value={record.item.updated_at} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="language" value={language} />
    </EditorialOperation>
  );

  const readiness = (key: Locale) => {
    const original = record.translations[key] ?? emptyTranslation;
    const changed = JSON.stringify(versions[key]) !== JSON.stringify(original);
    if (changed)
      return [
        t(
          "Edited · save to verify",
          "معدّل · احفظ للتحقق",
          "Düzenlendi · doğrulamak için kaydedin",
        ),
        "gold",
      ] as const;
    if (original.review === "approved")
      return [t("Approved", "معتمد", "Onaylandı"), "success"] as const;
    if (original.review === "rejected")
      return [
        t("Revision requested", "تعديلات مطلوبة", "Düzeltme istendi"),
        "gold",
      ] as const;
    if (original.complete)
      return [
        t("Awaiting review", "بانتظار المراجعة", "İnceleme bekliyor"),
        "info",
      ] as const;
    return [t("Incomplete", "غير مكتمل", "Eksik"), "muted"] as const;
  };
  const languages = (
    <div
      className="record-languages"
      role="group"
      aria-label={t("Editing language", "لغة التحرير", "Düzenleme dili")}
    >
      {editorLocales.map((key) => {
        const [label, tone] = readiness(key);
        return (
          <button
            key={key}
            type="button"
            className="ui-button ui-button--outline"
            aria-pressed={language === key}
            onClick={() => setLanguage(key)}
          >
            <span lang={key}>{locales[key].label}</span>
            <span className="record-badge" data-tone={tone}>
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  const title = record.translations[locale]?.title || record.item.slug;
  const saveLabel = t("Save draft", "حفظ المسودة", "Taslağı kaydet");
  const state = pending
    ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
    : failed
      ? t("Save failed", "فشل الحفظ", "Kaydedilemedi")
      : dirty
        ? t(
            "Unsaved changes",
            "تعديلات غير محفوظة",
            "Kaydedilmemiş değişiklikler",
          )
        : record.revision || committed
          ? t("Saved", "محفوظ", "Kaydedildi")
          : t(
              "No draft changes",
              "لا تعديلات في المسودة",
              "Taslakta değişiklik yok",
            );

  return (
    <div className="record-studio">
      <header className="record-toolbar">
        <a className="ui-link" href={adminHref(locale, "content")}>
          <AdminIcon name="content" />{" "}
          {t("Content records", "سجلات المحتوى", "İçerik kayıtları")}
        </a>
        <form
          action={save}
          ref={saveForm}
          className="record-save"
          onSubmit={(event) => {
            if (locked.current || pending || disabled || !dirty) {
              event.preventDefault();
              return;
            }
            locked.current = true;
          }}
        >
          <input type="hidden" name="action" value="save" />
          <input type="hidden" name="expected" value={record.item.updated_at} />
          <input type="hidden" name="draft" value={draft} />
          <span
            role="status"
            className="record-badge"
            data-tone={failed || dirty ? "gold" : "success"}
          >
            {state}
          </span>
          {!disabled && (
            <button
              className="ui-button b3-primary"
              disabled={pending || !dirty}
              aria-keyshortcuts="Control+S Meta+S"
            >
              <AdminIcon name="drafts" /> {saveLabel}
            </button>
          )}
        </form>
        {failed && <AdminFeedback locale={locale} result={attempt.result} />}
      </header>

      <div
        className="record-tabs"
        role="tablist"
        aria-label={t(
          "Editorial workspace",
          "مساحة التحرير",
          "İçerik çalışma alanı",
        )}
        onKeyDown={(event) => {
          const rtl = locales[locale].direction === "rtl";
          const index = editorialTabs.findIndex(([key]) => key === tab);
          const last = editorialTabs.length - 1;
          const step =
            event.key === "ArrowRight"
              ? rtl
                ? -1
                : 1
              : event.key === "ArrowLeft"
                ? rtl
                  ? 1
                  : -1
                : 0;
          if (!step && event.key !== "Home" && event.key !== "End") return;
          event.preventDefault();
          const target =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? last
                : (index + step + editorialTabs.length) % editorialTabs.length;
          const key = editorialTabs[target][0];
          selectTab(key);
          document.getElementById(id + "-" + key)?.focus();
        }}
      >
        {editorialTabs.map(([key, en, ar, tr, icon]) => (
          <button
            key={key}
            id={id + "-" + key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-controls={id + "-panel-" + key}
            tabIndex={tab === key ? 0 : -1}
            onClick={() => selectTab(key)}
          >
            <AdminIcon name={icon} /> {t(en, ar, tr)}
          </button>
        ))}
      </div>

      <div className="record-scroll" ref={panel}>
        <div className="record-intro b3-hero">
          <div>
            <h1>
              <bdi>{title}</bdi>
            </h1>
            <p>
              {kindLabel} · <bdi>{record.item.slug}</bdi>
            </p>
          </div>
          <div className="record-row">
            <span
              className="record-badge"
              data-tone={
                record.item.status === "published" ? "success" : "gold"
              }
            >
              {editorialValue(locale, record.item.status)}
            </span>
            <span className="record-badge" data-tone="info">
              {visibilityLabel(record.item.visibility)}
            </span>
          </div>
        </div>

        {editorialTabs.map(([key]) => (
          <div
            key={key}
            id={id + "-panel-" + key}
            role="tabpanel"
            aria-labelledby={id + "-" + key}
            tabIndex={0}
            hidden={tab !== key}
            className="record-tabpanel"
          >
            {(key === "content" || key === "preview" || key === "review") &&
              tab === key &&
              languages}
            {key === "content" && (
              <fieldset
                className="record-editable"
                disabled={disabled || pending}
                aria-label={t("Translation", "الترجمة", "Çeviri")}
              >
                <section
                  className="admin-form admin-card b3-surface"
                  lang={language}
                  dir={locales[language].direction}
                >
                  <h2>{locales[language].label}</h2>
                  <label>
                    {phrase(language, "Title", "العنوان", "Başlık")}
                    <input
                      maxLength={300}
                      placeholder={phrase(
                        language,
                        "Required for review",
                        "مطلوب للمراجعة",
                        "İnceleme için gerekli",
                      )}
                      value={version.title}
                      onChange={(event) =>
                        setVersion({ ...version, title: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    {phrase(language, "Summary", "الملخص", "Özet")}
                    <textarea
                      rows={3}
                      maxLength={4000}
                      placeholder={phrase(
                        language,
                        "Required for review",
                        "مطلوب للمراجعة",
                        "İnceleme için gerekli",
                      )}
                      value={version.summary}
                      onChange={(event) =>
                        setVersion({ ...version, summary: event.target.value })
                      }
                    />
                  </label>
                  <BlockEditor
                    key={language}
                    locale={language}
                    blocks={version.body.blocks}
                    media={references.media}
                    change={(blocks) =>
                      setVersion({ ...version, body: { blocks } })
                    }
                  />
                </section>
              </fieldset>
            )}
            {key === "details" && (
              <fieldset
                className="record-editable"
                disabled={disabled || pending}
                aria-label={t("Record fields", "حقول السجل", "Kayıt alanları")}
              >
                <section className="admin-form admin-card b3-surface">
                  <h2>
                    {t("Shared fields", "الحقول المشتركة", "Ortak alanlar")}
                  </h2>
                  <div className="record-fields">
                    <label>
                      {phrase(
                        locale,
                        "Visibility on publication",
                        "الرؤية عند النشر",
                        "Yayın görünürlüğü",
                      )}
                      <select
                        value={metadata.visibility}
                        onChange={(e) => {
                          setMetadata({
                            ...metadata,
                            visibility: e.target
                              .value as typeof metadata.visibility,
                          });
                        }}
                      >
                        {visibilityLabels.map((option) => (
                          <option key={option[0]} value={option[0]}>
                            {rowLabel(locale, option)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {phrase(locale, "Sort order", "ترتيب العرض", "Sıralama")}
                      <input
                        type="number"
                        value={metadata.sort}
                        onChange={(e) => {
                          setMetadata({
                            ...metadata,
                            sort: Number(e.target.value),
                          });
                        }}
                      />
                    </label>
                    <label className="record-check">
                      <input
                        type="checkbox"
                        checked={metadata.featured}
                        onChange={(e) => {
                          setMetadata({
                            ...metadata,
                            featured: e.target.checked,
                          });
                        }}
                      />{" "}
                      {phrase(locale, "Featured", "مميّز", "Öne çıkan")}
                    </label>
                  </div>
                  <h2>{kindLabel}</h2>
                  <div className="record-fields">
                    {domainFields[record.item.kind].map((field) => {
                      const change = (value: string | boolean) => {
                        setMetadata({
                          ...metadata,
                          fields: { ...metadata.fields, [field.name]: value },
                        });
                      };
                      const items =
                        field.type === "organization"
                          ? references.organizations.map(({ id, name }) => [
                              id,
                              name,
                            ])
                          : field.options?.map((value) => [
                              value,
                              editorialValue(locale, value),
                            ]);
                      if (field.type === "related") {
                        const selected = String(metadata.fields[field.name])
                          .split(",")
                          .filter(Boolean);
                        return (
                          <EditorialPicker
                            key={field.name}
                            locale={locale}
                            title={t(...field.labels)}
                            choices={relatedChoices}
                            selected={selected}
                            limit={20}
                            change={(ids) => change(ids.join(","))}
                          />
                        );
                      }
                      return (
                        <label
                          key={field.name}
                          className={
                            field.type === "flag" ? "record-check" : undefined
                          }
                        >
                          {phrase(locale, ...field.labels)}
                          {field.type === "flag" ? (
                            <input
                              type="checkbox"
                              checked={metadata.fields[field.name] === true}
                              onChange={(e) => change(e.target.checked)}
                            />
                          ) : items ? (
                            <select
                              value={String(metadata.fields[field.name])}
                              onChange={(e) => change(e.target.value)}
                            >
                              {!field.options && <option value="">—</option>}
                              {items.map(([key, name]) => (
                                <option key={key} value={key}>
                                  {name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={field.type ?? "text"}
                              value={String(metadata.fields[field.name])}
                              maxLength={1000}
                              onChange={(e) => change(e.target.value)}
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </section>
              </fieldset>
            )}
            {key === "attachments" && (
              <fieldset
                className="record-editable"
                disabled={disabled || pending}
                aria-label={t(
                  "Record attachments",
                  "مرفقات السجل",
                  "Kayıt ekleri",
                )}
              >
                <section className="admin-card admin-form b3-surface">
                  <h2>{phrase(locale, "Attachments", "المرفقات", "Ekler")}</h2>
                  {attachments.map(({ id, access }) => {
                    const asset = attachmentReferences.find(
                      (entry) => entry.id === id,
                    );
                    const name = asset?.original_filename ?? id;
                    return (
                      <div key={id} className="record-attachment">
                        <a
                          className="ui-link"
                          target="_blank"
                          rel="noopener"
                          href={`/${locale}/owner/admin/vault/${id}`}
                        >
                          <bdi>{name}</bdi>
                        </a>
                        <label>
                          {phrase(locale, "Access", "الوصول", "Erişim")}
                          <select
                            value={access}
                            onChange={(event) =>
                              updateAttachments(
                                attachments.map((entry) =>
                                  entry.id === id
                                    ? {
                                        ...entry,
                                        access: event.target
                                          .value as typeof access,
                                      }
                                    : entry,
                                ),
                              )
                            }
                          >
                            <option value="private">
                              {phrase(locale, "Private", "خاص", "Özel")}
                            </option>
                            {(asset?.public_view ||
                              access === "public_view_only") && (
                              <option value="public_view_only">
                                {phrase(
                                  locale,
                                  "Public view",
                                  "عرض عام",
                                  "Herkese açık görüntüleme",
                                )}
                              </option>
                            )}
                            {(asset?.public_download ||
                              access === "public_download") && (
                              <option value="public_download">
                                {phrase(
                                  locale,
                                  "Public download",
                                  "تنزيل عام",
                                  "Herkese açık indirme",
                                )}
                              </option>
                            )}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="ui-link"
                          onClick={() =>
                            updateAttachments(
                              attachments.filter((entry) => entry.id !== id),
                            )
                          }
                        >
                          {phrase(locale, "Remove", "إزالة", "Kaldır")}
                        </button>
                      </div>
                    );
                  })}
                  {attachments.length < 30 && (
                    <div className="record-fields">
                      <label>
                        {t(
                          "Search approved files",
                          "ابحث في الملفات المعتمدة",
                          "Onaylı dosyaları ara",
                        )}
                        <input
                          type="search"
                          value={assetQuery}
                          onChange={(event) =>
                            setAssetQuery(event.target.value)
                          }
                        />
                      </label>
                      <label>
                        {t(
                          "Add approved Vault asset",
                          "إضافة ملف معتمد من الخزنة",
                          "Kasadan onaylı dosya ekle",
                        )}
                        <select
                          value=""
                          disabled={!availableAssets.length}
                          onChange={(event) => {
                            const id = event.target.value;
                            if (id)
                              updateAttachments([
                                ...attachments,
                                { id, access: "private" },
                              ]);
                          }}
                        >
                          <option value="">
                            {availableAssets.length
                              ? t("Select", "اختر", "Seçin")
                              : t(
                                  "No matching files",
                                  "لا توجد ملفات مطابقة",
                                  "Eşleşen dosya yok",
                                )}
                          </option>
                          {availableAssets.map((asset) => (
                            <option key={asset.id} value={asset.id}>
                              {asset.original_filename ?? asset.id}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </section>
              </fieldset>
            )}
            {key === "preview" && tab === key && (
              <>
                <p className="record-preview-note">
                  <AdminIcon name="security" />{" "}
                  {t(
                    "Private preview · shows current edits",
                    "معاينة خاصة · تعرض التعديلات الحالية",
                    "Özel önizleme · güncel düzenlemeleri gösterir",
                  )}
                </p>
                <article
                  className="admin-card b3-surface record-preview"
                  lang={language}
                  dir={locales[language].direction}
                >
                  <h2>
                    {version.title ||
                      t(
                        "Untitled draft",
                        "مسودة بلا عنوان",
                        "Başlıksız taslak",
                      )}
                  </h2>
                  <p>{version.summary}</p>
                  <RichContent
                    blocks={version.body.blocks}
                    asset={(id) => {
                      const image = references.media.find(
                        (asset) => asset.id === id && asset.kind === "image",
                      );
                      return image?.width && image.height
                        ? {
                            src: `/api/owner/assets/${id}`,
                            width: image.width,
                            height: image.height,
                          }
                        : undefined;
                    }}
                  />
                  {attachments.length > 0 && (
                    <ul>
                      {attachments.map(({ id }) => {
                        const asset = attachmentReferences.find(
                          (entry) => entry.id === id,
                        );
                        const operation = asset?.mime_type.startsWith("image/")
                          ? "preview"
                          : "download";
                        return (
                          <li key={id}>
                            <a
                              className="ui-link"
                              target="_blank"
                              rel="noopener"
                              href={`/api/owner/vault/${id}/${operation}`}
                            >
                              <bdi>{asset?.original_filename ?? id}</bdi>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>
              </>
            )}
            {key === "review" && tab === key && (
              <section className="admin-card b3-surface">
                <h2>
                  {t(
                    "Review and publication",
                    "المراجعة والنشر",
                    "İnceleme ve yayın",
                  )}
                </h2>
                <dl className="record-facts">
                  <div>
                    <dt>
                      {t("Draft revision", "إصدار المسودة", "Taslak sürümü")}
                    </dt>
                    <dd>{record.revision || "—"}</dd>
                  </div>
                  <div>
                    <dt>
                      {t(
                        "Published revision",
                        "الإصدار المنشور",
                        "Yayımlanan sürüm",
                      )}
                    </dt>
                    <dd>{record.live ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>
                      {t(
                        "Draft visibility",
                        "رؤية المسودة",
                        "Taslak görünürlüğü",
                      )}
                    </dt>
                    <dd>{visibilityLabel(metadata.visibility)}</dd>
                  </div>
                  <div>
                    <dt>
                      {t(
                        "Current record visibility",
                        "رؤية السجل الحالية",
                        "Geçerli kayıt görünürlüğü",
                      )}
                    </dt>
                    <dd>{visibilityLabel(record.item.visibility)}</dd>
                  </div>
                </dl>
                {dirty && (
                  <p>
                    {t(
                      "Save changes before reviewing or publishing.",
                      "احفظ التعديلات قبل المراجعة أو النشر.",
                      "İncelemeden veya yayımlamadan önce değişiklikleri kaydedin.",
                    )}
                  </p>
                )}
                {!dirty &&
                  !disabled &&
                  record.revision !== record.live &&
                  !saved?.complete && (
                    <p>
                      {t(
                        "The selected language needs a title and summary before review.",
                        "تحتاج اللغة المختارة إلى عنوان وملخص قبل المراجعة.",
                        "Seçilen dil incelemeden önce başlık ve özet gerektirir.",
                      )}
                    </p>
                  )}
                <div className="record-row">
                  {!dirty &&
                    !disabled &&
                    saved?.complete &&
                    !saved.review &&
                    record.revision !== record.live &&
                    operation(
                      "review",
                      t(
                        "Approve this language",
                        "اعتماد هذه اللغة",
                        "Bu dili onayla",
                      ),
                    )}
                  {!dirty &&
                    !disabled &&
                    record.revision !== record.live &&
                    editorLocales.every(
                      (key) => record.translations[key]?.review === "approved",
                    ) &&
                    operation(
                      "publish",
                      t(
                        "Publish reviewed revision",
                        "نشر الإصدار المراجع",
                        "Onaylanan sürümü yayımla",
                      ),
                    )}
                  {record.live !== null &&
                    !dirty &&
                    operation(
                      "withdraw",
                      t(
                        "Withdraw from publication",
                        "سحب النشر",
                        "Yayından kaldır",
                      ),
                    )}
                  {!dirty &&
                    (disabled
                      ? operation(
                          "restore",
                          t(
                            "Restore as draft",
                            "استعادة كمسودة",
                            "Taslak olarak geri yükle",
                          ),
                        )
                      : operation(
                          "archive",
                          t("Archive record", "أرشفة السجل", "Kaydı arşivle"),
                        ))}
                </div>
                <p>
                  {t(
                    "Visitors can copy publicly viewable material.",
                    "يمكن للزائر نسخ المواد المعروضة للعامة.",
                    "Ziyaretçiler herkese açık içerikleri kopyalayabilir.",
                  )}
                </p>
              </section>
            )}
            {key === "history" && tab === key && (
              <section className="admin-card b3-surface">
                <h2>
                  {t("Revision history", "سجل الإصدارات", "Sürüm geçmişi")}
                </h2>
                {record.history.length === 0 && (
                  <p>
                    {t(
                      "No versions have been published yet.",
                      "لم تُنشر إصدارات بعد.",
                      "Henüz yayımlanmış sürüm yok.",
                    )}
                  </p>
                )}
                {record.history.map((entry) => (
                  <article key={entry.revision} className="record-history-item">
                    <header className="record-row">
                      <h3>
                        {t("Revision", "الإصدار", "Sürüm")} {entry.revision}
                      </h3>
                      <time dateTime={entry.created_at}>
                        {formatter.format(new Date(entry.created_at))} ·{" "}
                        <bdi>UTC</bdi>
                      </time>
                      {record.live === entry.revision && (
                        <span className="record-badge" data-tone="success">
                          {t(
                            "Currently published",
                            "منشور حاليًا",
                            "Şu anda yayında",
                          )}
                        </span>
                      )}
                    </header>
                    <dl className="record-facts">
                      {snapshotTitles(entry.snapshot).map(
                        ({ locale: key, title }) => (
                          <div key={key}>
                            <dt lang={key}>{locales[key].label}</dt>
                            <dd lang={key} dir={locales[key].direction}>
                              {title}
                            </dd>
                          </div>
                        ),
                      )}
                    </dl>
                    <details>
                      <summary>
                        {t(
                          "Advanced technical details",
                          "التفاصيل التقنية المتقدمة",
                          "Gelişmiş teknik ayrıntılar",
                        )}
                      </summary>
                      <pre className="admin-history" dir="ltr">
                        {JSON.stringify(entry.snapshot, null, 2)}
                      </pre>
                    </details>
                    {!disabled &&
                      !dirty &&
                      operation(
                        "restore_version",
                        t(
                          "Restore in a new draft",
                          "استعادة في مسودة جديدة",
                          "Yeni taslakta geri yükle",
                        ),
                        entry.revision,
                      )}
                  </article>
                ))}
              </section>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
