"use client";

import { useEffect, useState } from "react";
import { RichContent } from "../rich-content";
import {
  domainFields,
  editorLocales,
  emptyTranslation,
  visibilityLabels,
  type AdminRecord,
  type AdminReferences,
  type AttachmentReferences,
} from "../../lib/admin/editorial";
import { phrase, rowLabel } from "../../lib/admin/labels";
import { locales, type Locale } from "../../lib/locales";
import { AdminForm, type AdminAction } from "./form";
import { BlockEditor } from "./block-editor";

export function RecordEditor({
  record,
  references,
  attachmentReferences,
  relatedChoices,
  locale,
  action,
}: {
  record: AdminRecord;
  references: AdminReferences;
  attachmentReferences: AttachmentReferences;
  relatedChoices: readonly { id: string; title: string }[];
  locale: Locale;
  action: AdminAction;
}) {
  const [language, setLanguage] = useState<Locale>(locale);
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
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
  const attachments = metadata.attachments ?? [];
  const updateAttachments = (next: typeof attachments) => {
    setMetadata({ ...metadata, attachments: next });
    setDirty(true);
  };
  const [versions, setVersions] = useState({
    en: record.translations.en ?? emptyTranslation,
    ar: record.translations.ar ?? emptyTranslation,
    tr: record.translations.tr ?? emptyTranslation,
  });
  const version = versions[language];
  const saved = record.translations[language];
  const setVersion = (next: typeof version) => {
    setVersions({ ...versions, [language]: next });
    setDirty(true);
  };
  const disabled = record.item.status === "archived";
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const operation = (
    key: string,
    label: string,
    revision = record.revision,
  ) => (
    <AdminForm action={action} locale={locale} submit={label} secondary>
      <input type="hidden" name="action" value={key} />
      <input type="hidden" name="expected" value={record.item.updated_at} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="language" value={language} />
    </AdminForm>
  );
  return (
    <>
      <div
        className="admin-inline"
        role="group"
        aria-label={phrase(
          locale,
          "Editing language",
          "لغة التحرير",
          "Düzenleme dili",
        )}
      >
        {editorLocales.map((key) => (
          <button
            key={key}
            type="button"
            className="ui-button ui-button--outline"
            aria-pressed={language === key}
            onClick={() => setLanguage(key)}
            lang={key}
          >
            {locales[key].label} ·{" "}
            {versions[key].title.trim() && versions[key].summary.trim()
              ? "✓"
              : "○"}
          </button>
        ))}
        <button
          type="button"
          className="ui-button ui-button--outline"
          aria-pressed={preview}
          onClick={() => setPreview(!preview)}
        >
          {phrase(locale, "Preview", "معاينة", "Önizleme")}
        </button>
      </div>
      {preview && (
        <article
          className="admin-card"
          lang={language}
          dir={locales[language].direction}
        >
          <h2>{version.title}</h2>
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
      )}
      {dirty && (
        <p role="status">
          {phrase(
            locale,
            "Unsaved edits. Save before review or publication.",
            "تعديلات غير محفوظة. احفظها قبل المراجعة أو النشر.",
            "Kaydedilmemiş düzenlemeler. İnceleme veya yayından önce kaydedin.",
          )}
        </p>
      )}
      {!disabled && (
        <AdminForm
          action={action}
          locale={locale}
          submit={phrase(locale, "Save draft", "حفظ المسودة", "Taslağı kaydet")}
        >
          <input type="hidden" name="action" value="save" />
          <input type="hidden" name="expected" value={record.item.updated_at} />
          <input
            type="hidden"
            name="draft"
            value={JSON.stringify({ metadata, translations: versions })}
          />
          <section
            className="admin-card"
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
              change={(blocks) => setVersion({ ...version, body: { blocks } })}
            />
          </section>
          <details className="admin-card">
            <summary>
              {phrase(
                locale,
                "Shared fields",
                "الحقول المشتركة",
                "Ortak alanlar",
              )}
            </summary>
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
                    visibility: e.target.value as typeof metadata.visibility,
                  });
                  setDirty(true);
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
                  setMetadata({ ...metadata, sort: Number(e.target.value) });
                  setDirty(true);
                }}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={metadata.featured}
                onChange={(e) => {
                  setMetadata({ ...metadata, featured: e.target.checked });
                  setDirty(true);
                }}
              />{" "}
              {phrase(locale, "Featured", "مميّز", "Öne çıkan")}
            </label>
            {domainFields[record.item.kind].map((field) => {
              const change = (value: string | boolean) => {
                setMetadata({
                  ...metadata,
                  fields: { ...metadata.fields, [field.name]: value },
                });
                setDirty(true);
              };
              const items =
                field.type === "organization"
                  ? references.organizations.map(({ id, name }) => [id, name])
                  : field.type === "media"
                    ? references.media
                        .filter(({ kind }) => kind === "image")
                        .map(({ id, width, height }) => [
                          id,
                          `${width} × ${height} · ${id.slice(0, 8)}`,
                        ])
                    : field.options?.map((value) => [
                        value,
                        value.replaceAll("_", " "),
                      ]);
              if (field.type === "related") {
                const selected = String(metadata.fields[field.name])
                  .split(",")
                  .filter(Boolean);
                const unavailable = selected.filter(
                  (id) => !relatedChoices.some((choice) => choice.id === id),
                );
                return (
                  <label key={field.name}>
                    {phrase(locale, ...field.labels)}
                    <select
                      multiple
                      size={6}
                      value={selected}
                      onChange={(event) =>
                        change(
                          Array.from(event.currentTarget.selectedOptions)
                            .slice(0, 20)
                            .map((option) => option.value)
                            .join(","),
                        )
                      }
                    >
                      {relatedChoices.map(({ id, title }) => (
                        <option key={id} value={id}>
                          {title}
                        </option>
                      ))}
                      {unavailable.map((id) => (
                        <option key={id} value={id}>
                          {phrase(
                            locale,
                            "Unavailable record",
                            "سجل غير متاح",
                            "Kullanılamayan kayıt",
                          )}{" "}
                          · {id.slice(0, 8)}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              }
              return (
                <label key={field.name}>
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
          </details>
          <fieldset className="admin-card">
            <legend>
              {phrase(locale, "Attachments", "المرفقات", "Ekler")}
            </legend>
            {attachments.map(({ id, access }) => {
              const asset = attachmentReferences.find(
                (entry) => entry.id === id,
              );
              const name = asset?.original_filename ?? id;
              return (
                <div key={id}>
                  <a href={`/${locale}/owner/admin/vault/${id}`}>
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
                                  access: event.target.value as typeof access,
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
              <label>
                {phrase(
                  locale,
                  "Add approved Vault asset",
                  "إضافة ملف معتمد من الخزنة",
                  "Kasadan onaylı dosya ekle",
                )}
                <select
                  value=""
                  onChange={(event) => {
                    const id = event.target.value;
                    if (id)
                      updateAttachments([
                        ...attachments,
                        { id, access: "private" },
                      ]);
                  }}
                >
                  <option value="">—</option>
                  {attachmentReferences
                    .filter(
                      (asset) => !attachments.some(({ id }) => id === asset.id),
                    )
                    .map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.original_filename ?? asset.id}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </fieldset>
        </AdminForm>
      )}
      <section className="admin-card">
        <h2>
          {phrase(
            locale,
            "Review and publication",
            "المراجعة والنشر",
            "İnceleme ve yayın",
          )}
        </h2>
        <p>
          {phrase(locale, "Draft revision", "إصدار المسودة", "Taslak sürümü")}{" "}
          {record.revision} ·{" "}
          {phrase(
            locale,
            "Published revision",
            "الإصدار المنشور",
            "Yayımlanan sürüm",
          )}{" "}
          {record.live ?? "—"}
        </p>
        <ul className="admin-inline">
          {editorLocales.map((key) => (
            <li key={key}>
              <bdi>{key.toUpperCase()}</bdi>{" "}
              {record.translations[key]?.review === "approved"
                ? phrase(locale, "Approved", "معتمد", "Onaylandı")
                : record.translations[key]?.complete
                  ? phrase(
                      locale,
                      "Awaiting review",
                      "بانتظار المراجعة",
                      "İnceleme bekliyor",
                    )
                  : phrase(locale, "Incomplete", "غير مكتمل", "Eksik")}
            </li>
          ))}
        </ul>
        <div className="admin-inline">
          {!dirty &&
            !disabled &&
            saved?.complete &&
            !saved.review &&
            record.revision !== record.live &&
            operation(
              "review",
              phrase(
                locale,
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
              phrase(
                locale,
                "Publish reviewed revision",
                "نشر الإصدار المراجع",
                "Onaylanan sürümü yayımla",
              ),
            )}
          {record.live !== null &&
            !dirty &&
            operation(
              "withdraw",
              phrase(
                locale,
                "Withdraw from publication",
                "سحب النشر",
                "Yayından kaldır",
              ),
            )}
        </div>
        {!dirty &&
          (disabled ? (
            operation(
              "restore",
              phrase(
                locale,
                "Restore as draft",
                "استعادة كمسودة",
                "Taslak olarak geri yükle",
              ),
            )
          ) : (
            <details>
              <summary>
                {phrase(
                  locale,
                  "Archive options",
                  "خيارات الأرشفة",
                  "Arşiv seçenekleri",
                )}
              </summary>
              {operation(
                "archive",
                phrase(
                  locale,
                  "Confirm archive",
                  "تأكيد الأرشفة",
                  "Arşivlemeyi onayla",
                ),
              )}
            </details>
          ))}
        <p>
          {phrase(
            locale,
            "Visitors can copy publicly viewable material.",
            "يمكن للزائر نسخ المواد المعروضة للعامة.",
            "Ziyaretçiler herkese açık içerikleri kopyalayabilir.",
          )}
        </p>
      </section>
      <section className="admin-card">
        <h2>
          {phrase(locale, "Revision history", "سجل الإصدارات", "Sürüm geçmişi")}
        </h2>
        {record.history.map((entry) => (
          <details key={entry.revision}>
            <summary>
              {phrase(locale, "Revision", "الإصدار", "Sürüm")} {entry.revision}{" "}
              ·{" "}
              <time dateTime={entry.created_at}>
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: "medium",
                  timeZone: "UTC",
                }).format(new Date(entry.created_at))}
              </time>
            </summary>
            <pre className="admin-history" dir="ltr">
              {JSON.stringify(entry.snapshot, null, 2)}
            </pre>
            {!disabled &&
              !dirty &&
              operation(
                "restore_version",
                phrase(
                  locale,
                  "Restore in a new draft",
                  "استعادة في مسودة جديدة",
                  "Yeni taslakta geri yükle",
                ),
                entry.revision,
              )}
          </details>
        ))}
      </section>
    </>
  );
}
