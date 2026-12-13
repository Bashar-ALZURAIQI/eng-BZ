import { z } from "zod";
import { AdminForm } from "../../../../../components/admin/form";
import { CvSummaryEditor } from "../../../../../components/admin/cv-summary-editor";
import { DeleteConfirmation } from "../../../../../components/admin/vault-lifecycle";
import { CvVerification } from "../../../../../components/admin/cv-verification";
import { VaultSharing } from "../../../../../components/admin/vault-sharing";
import { adminRead } from "../../../../../lib/admin/data";
import { phrase } from "../../../../../lib/admin/labels";
import { changeCv } from "../../../../../lib/cv/actions";
import {
  changeCvVersion,
  deleteCvDraft,
} from "../../../../../lib/cv/lifecycle-actions";
import {
  cvDocument,
  cvTemplates,
  orders,
  renderCvHtml,
  sectionNames,
} from "../../../../../lib/cv/document";
import {
  cvDraftOptions,
  cvLink,
  sectionKeys,
} from "../../../../../lib/cv/options";
import { cvPhoto } from "../../../../../lib/cv/photo";
import { ownerLocale } from "../../../../../lib/owner/pages";
import "./cv-workspace.css";

const profileSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  target: z.string(),
  locale: z.enum(["en", "ar", "tr"]),
  template: z.string(),
  status: z.enum(["draft", "published", "archived"]),
  updated_at: z.string(),
});
const detailSchema = z.object({
  profile: profileSchema.extend({
    config: cvDraftOptions.extend({
      summary: z.string().optional(),
      recordIds: z.array(z.uuid()).optional(),
    }),
  }),
  versions: z.array(
    z.object({
      id: z.uuid(),
      revision: z.number(),
      approved_at: z.string(),
      locale: z.string(),
      template: z.string(),
      asset: z.uuid().nullish(),
      snapshot: z.record(z.string(), z.unknown()),
    }),
  ),
});

const templates = [
  [
    "technical",
    "Engineering / Technical",
    "هندسية وتقنية",
    "Mühendislik ve Teknik",
  ],
  ["ats", "ATS-friendly", "ملائمة لأنظمة ATS", "ATS uyumlu"],
  ["academic", "Academic", "أكاديمية", "Akademik"],
  ["signature", "Executive", "تنفيذية", "Yönetici"],
  ["editorial", "Modern Professional", "مهنية حديثة", "Modern Profesyonel"],
  ["compact", "Scholarship Application", "طلب منحة", "Burs Başvurusu"],
] as const;

export default async function CvStudio({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    id?: string;
    q?: string;
    status?: string;
    preview?: string;
    share?: string;
    templates?: string;
    template?: string;
  }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const query = await searchParams;
  const root = `/${locale}/owner/admin/cv`;
  const id = z.uuid().safeParse(query.id);
  const [result, detail, portraitReferences] = await Promise.all([
    client.rpc("cv_profiles"),
    id.success ? client.rpc("cv_profile_detail", { p_id: id.data }) : null,
    client.rpc("admin_portrait_references"),
  ]);
  const parsed = z.array(profileSchema).safeParse(result.data);
  const selected = detailSchema.safeParse(detail?.data);
  const profile = selected.success ? selected.data.profile : null;
  const allowDraftDeletion =
    profile?.status === "archived" &&
    selected.success &&
    selected.data.versions.length === 0;
  const factors = allowDraftDeletion
    ? ((await client.auth.mfa.listFactors()).data?.totp.filter(
        (factor) => factor.status === "verified",
      ) ?? [])
    : [];
  const shareVersion = selected.success
    ? selected.data.versions.find((version) => version.id === query.share)
    : null;
  const shareAsset = shareVersion?.asset;
  const shares = shareAsset
    ? (await client.rpc("admin_asset_shares", { p_asset: shareAsset })).data
    : null;
  const cvLocale = profile?.locale ?? locale;
  const response = await client.rpc("cv_content_choices", {
    p_locale: cvLocale,
  });
  const choices = z
    .object({
      records: z.array(
        z.object({
          id: z.uuid(),
          kind: z.enum(sectionKeys),
          slug: z.string(),
          title: z.string().nullable(),
          summary: z.string().nullable(),
        }),
      ),
      links: z.array(cvLink.extend({ id: z.uuid() })),
    })
    .safeParse(response.data);
  const items = choices.success
    ? choices.data.records.map(({ id, ...rest }) => ({ ...rest, item_id: id }))
    : [];
  const professional = choices.success ? choices.data.links : [];
  const portraitList = z
    .object({
      media: z.array(
        z.object({
          id: z.uuid(),
          created_at: z.string(),
        }),
      ),
    })
    .safeParse(portraitReferences.data);
  const portraits = portraitList.success ? portraitList.data.media : [];
  const config = profile?.config;
  const chosen = z.enum(cvTemplates).safeParse(query.template).data;
  const template = z
    .enum(cvTemplates)
    .safeParse(profile?.template ?? "technical");
  const defaultSections = [
    ...new Set([
      ...(template.success ? orders[template.data] : []),
      ...sectionKeys,
    ]),
  ];
  const sectionLayout =
    config?.sectionLayout ??
    defaultSections.map((key) => ({ key, visible: true }));
  const historical = selected.success
    ? selected.data.versions.find((version) => version.id === query.preview)
    : null;
  const printable = cvDocument.safeParse(
    historical
      ? {
          ...historical.snapshot,
          locale: historical.locale,
          template: historical.template,
        }
      : query.preview === "draft" && profile
        ? {
            ...profile,
            config: {
              ...profile.config,
              resolvedLinks: professional.filter(({ id }) =>
                profile.config.professionalLinkIds?.includes(id),
              ),
            },
            sections: profile.config.sectionLayout,
            records: (profile.config.recordIds ?? []).flatMap((recordId) => {
              const item = items.find(({ item_id }) => item_id === recordId);
              const manual = profile.config.manualRecords?.[recordId];
              if (!item) return [];
              if (item.title)
                return [{ ...item, id: recordId, summary: item.summary ?? "" }];
              return manual?.locale === cvLocale
                ? [
                    {
                      ...item,
                      id: recordId,
                      title: manual.title,
                      summary: manual.summary,
                    },
                  ]
                : [];
            }),
          }
        : null,
  );
  const picture =
    printable.success && printable.data.config.portrait
      ? await cvPhoto(client, printable.data.config.portrait)
      : null;
  const previewHtml =
    printable.success && (!printable.data.config.portrait || picture)
      ? await renderCvHtml({ ...printable.data, photo: picture ?? undefined })
      : null;
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const gallery =
    query.templates === "1"
      ? await Promise.all(
          templates.map(async ([key, en, ar, tr]) => ({
            key,
            title: t(en, ar, tr),
            html: await renderCvHtml({
              locale,
              template: key,
              name: t("Sample CV", "سيرة تجريبية", "Örnek özgeçmiş"),
              target: t(
                "Template preview",
                "معاينة القالب",
                "Şablon önizlemesi",
              ),
              config: {
                summary: t(
                  "Sample professional summary.",
                  "نموذج ملخص مهني.",
                  "Örnek mesleki özet.",
                ),
              },
              records: [
                {
                  kind: "education",
                  title: t("Sample program", "برنامج تجريبي", "Örnek program"),
                  summary: t(
                    "Coursework and applied research.",
                    "مقررات وبحث تطبيقي.",
                    "Dersler ve uygulamalı araştırma.",
                  ),
                },
                {
                  kind: "experience",
                  title: t("Sample role", "دور تجريبي", "Örnek görev"),
                  summary: t(
                    "Documented work on a team project.",
                    "عمل موثّق في مشروع جماعي.",
                    "Ekip projesinde belgelenmiş çalışma.",
                  ),
                },
              ],
            }),
          })),
        )
      : null;
  const statuses = {
    draft: t("Draft", "مسودة", "Taslak"),
    published: t("Approved", "معتمدة", "Onaylı"),
    archived: t("Archived", "مؤرشفة", "Arşivlenmiş"),
  };
  const search =
    typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const profiles = parsed.success
    ? parsed.data.filter(
        (row) =>
          (!query.status || row.status === query.status) &&
          `${row.name} ${row.target}`
            .toLocaleLowerCase(locale)
            .includes(search.toLocaleLowerCase(locale)),
      )
    : [];
  const action = changeCv.bind(null, locale);
  const identity = profile && (
    <>
      <input type="hidden" name="id" value={profile.id} />
      <input type="hidden" name="expected" value={profile.updated_at} />
    </>
  );

  return (
    <>
      <header className="admin-heading">
        <h1>{t("CV Studio", "استوديو السيرة الذاتية", "Özgeçmiş Stüdyosu")}</h1>
      </header>
      <section className="admin-card">
        <form method="get" className="admin-form">
          <label>
            {t("Search profiles", "البحث في السير", "Profillerde ara")}
            <input name="q" defaultValue={search} maxLength={120} />
          </label>
          <label>
            {t("Status", "الحالة", "Durum")}
            <select name="status" defaultValue={query.status}>
              <option value="">{t("All", "الكل", "Tümü")}</option>
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="ui-button" type="submit">
            {t("Filter", "تصفية", "Filtrele")}
          </button>
        </form>
        {!parsed.success ? (
          <p role="status">
            {t(
              "Profiles are unavailable.",
              "السير غير متاحة.",
              "Profiller kullanılamıyor.",
            )}
          </p>
        ) : (
          <ul>
            {profiles.map((row) => (
              <li key={row.id}>
                <a className="ui-link" href={`${root}?id=${row.id}`}>
                  <bdi>{row.name}</bdi>
                </a>{" "}
                · {statuses[row.status]}
              </li>
            ))}
          </ul>
        )}
        {profile && (
          <a className="ui-link" href={root}>
            {t("New profile", "سيرة جديدة", "Yeni profil")}
          </a>
        )}
      </section>
      {gallery ? (
        <section
          className="admin-card"
          aria-label={t(
            "CV template gallery",
            "معرض قوالب السيرة الذاتية",
            "Özgeçmiş şablon galerisi",
          )}
        >
          <ul className="admin-field-grid admin-template-gallery">
            {gallery.map(({ key, title, html }) => (
              <li className="admin-card" key={key}>
                <div className="admin-template-sheet" aria-hidden="true">
                  <iframe
                    title={title}
                    sandbox=""
                    srcDoc={html}
                    loading="lazy"
                    tabIndex={-1}
                  />
                </div>
                <a
                  className="ui-link"
                  href={`${root}?template=${key}#cv-editor`}
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <a className="ui-link" href={`${root}?templates=1`}>
          {t(
            "Browse template previews",
            "تصفّح معاينات القوالب",
            "Şablon önizlemelerine göz at",
          )}
        </a>
      )}
      {profile?.status !== "archived" && (
        <section className="admin-card" id="cv-editor">
          <h2>
            {profile?.name ??
              t("Create profile", "إنشاء سيرة", "Profil oluştur")}
          </h2>
          <AdminForm
            locale={locale}
            action={action}
            submit={
              profile
                ? t("Save draft", "حفظ المسودة", "Taslağı kaydet")
                : t("Create profile", "إنشاء سيرة", "Profil oluştur")
            }
          >
            <input
              type="hidden"
              name="action"
              value={profile ? "save" : "create"}
            />
            {identity}
            <input type="hidden" name="sourceLocale" value={cvLocale} />
            <label>
              {t("CV name", "اسم السيرة", "Özgeçmiş adı")}
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={profile?.name}
              />
            </label>
            <label>
              {t(
                "Target company or university",
                "الشركة أو الجامعة المستهدفة",
                "Hedef şirket veya üniversite",
              )}
              <input
                name="target"
                required
                maxLength={120}
                defaultValue={profile?.target}
              />
            </label>
            <label>
              {t("Language", "اللغة", "Dil")}
              <select name="locale" defaultValue={cvLocale}>
                <option value="en">English</option>
                <option value="ar">العربية</option>
                <option value="tr">Türkçe</option>
              </select>
            </label>
            <label>
              {t("Template", "القالب", "Şablon")}
              <select
                name="template"
                defaultValue={profile?.template ?? chosen ?? "technical"}
              >
                {templates.map(([value, en, ar, tr]) => (
                  <option key={value} value={value}>
                    {t(en, ar, tr)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t(
                "Target position or program",
                "الوظيفة أو البرنامج المستهدف",
                "Hedef pozisyon veya program",
              )}
              <input
                name="position"
                maxLength={120}
                defaultValue={config?.position}
              />
            </label>
            <label>
              {t("Approved photograph", "صورة معتمدة", "Onaylı fotoğraf")}
              <select name="portrait" defaultValue={config?.portrait ?? ""}>
                <option value="">
                  {t("No photograph", "دون صورة", "Fotoğraf yok")}
                </option>
                {portraits.map(({ id, created_at }) => (
                  <option key={id} value={id}>
                    {new Intl.DateTimeFormat(locale).format(
                      new Date(created_at),
                    )}{" "}
                    · {id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>
                {t(
                  "Optional contact details",
                  "بيانات الاتصال الاختيارية",
                  "İsteğe bağlı iletişim bilgileri",
                )}
              </legend>
              <label>
                {t("Email", "البريد الإلكتروني", "E-posta")}
                <input
                  name="contactEmail"
                  type="email"
                  defaultValue={
                    config?.links?.find(({ url }) => url.startsWith("mailto:"))
                      ?.label
                  }
                />
              </label>
              <label>
                {t("Telephone", "الهاتف", "Telefon")}
                <input
                  name="contactPhone"
                  type="tel"
                  defaultValue={
                    config?.links?.find(({ url }) => url.startsWith("tel:"))
                      ?.label
                  }
                />
              </label>
              <label>
                {t(
                  "Professional website",
                  "الموقع المهني",
                  "Profesyonel web sitesi",
                )}
                <input
                  name="contactWebsite"
                  type="url"
                  defaultValue={
                    config?.links?.find(({ url }) => url.startsWith("https:"))
                      ?.url
                  }
                />
              </label>
              <label>
                {t("Location", "الموقع الجغرافي", "Konum")}
                <input
                  name="location"
                  maxLength={120}
                  defaultValue={config?.location}
                />
              </label>
            </fieldset>
            {professional.length > 0 && (
              <fieldset>
                <legend>
                  {t(
                    "Approved professional links",
                    "الروابط المهنية المعتمدة",
                    "Onaylı profesyonel bağlantılar",
                  )}
                </legend>
                {professional.map(({ id, label }) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      name="professionalLinks"
                      value={id}
                      defaultChecked={config?.professionalLinkIds?.includes(id)}
                    />
                    <bdi>{label}</bdi>
                  </label>
                ))}
              </fieldset>
            )}
            <fieldset>
              <legend>
                {t(
                  "Sections and order",
                  "الأقسام وترتيبها",
                  "Bölümler ve sıralama",
                )}
              </legend>
              <label>
                <input
                  name="customSections"
                  type="checkbox"
                  defaultChecked={Boolean(config?.sectionLayout)}
                />
                {t(
                  "Use custom section settings",
                  "استخدام ترتيب أقسام مخصص",
                  "Özel bölüm ayarlarını kullan",
                )}
              </label>
              {sectionLayout.map(({ key, visible }, index) => (
                <div key={key}>
                  <label>
                    <input
                      type="checkbox"
                      name={`include-${key}`}
                      defaultChecked={visible}
                    />
                    {sectionNames[key][["en", "ar", "tr"].indexOf(locale)]}
                  </label>
                  <label>
                    {t("Position", "الترتيب", "Sıra")}
                    <input
                      type="number"
                      name={`position-${key}`}
                      min={1}
                      max={sectionKeys.length}
                      defaultValue={index + 1}
                    />
                  </label>
                </div>
              ))}
            </fieldset>
            <CvSummaryEditor
              key={profile?.updated_at ?? "new"}
              locale={locale}
              initial={profile?.config.summary}
            />
            {profile && (
              <fieldset>
                <legend>
                  {t(
                    "Reviewed content",
                    "المحتوى المُراجع",
                    "İncelenmiş içerik",
                  )}
                </legend>
                {(config?.recordIds ?? [])
                  .filter((id) => !items.some((item) => item.item_id === id))
                  .map((id) => (
                    <label key={id}>
                      <input
                        name="records"
                        value={id}
                        type="checkbox"
                        defaultChecked
                      />
                      {t(
                        "Previously selected record unavailable in this language",
                        "سجل محدد سابقًا غير متاح بهذه اللغة",
                        "Önceden seçilen kayıt bu dilde kullanılamıyor",
                      )}
                    </label>
                  ))}
                {items.map(
                  ({ item_id, title, slug }) =>
                    item_id && (
                      <div key={item_id}>
                        <label>
                          <input
                            type="checkbox"
                            name="records"
                            value={item_id}
                            defaultChecked={profile.config.recordIds?.includes(
                              item_id,
                            )}
                          />{" "}
                          <bdi>{title ?? slug}</bdi>
                        </label>
                        {title ? (
                          <label>
                            {t(
                              "Optional description override",
                              "وصف بديل اختياري",
                              "İsteğe bağlı açıklama değişikliği",
                            )}
                            <textarea
                              name={`description-${item_id}`}
                              maxLength={2000}
                              dir="auto"
                              defaultValue={config?.descriptions?.[item_id]}
                            />
                          </label>
                        ) : (
                          <fieldset>
                            <legend>
                              {t(
                                "Complete this record in the selected CV language",
                                "استكمل هذا السجل باللغة المختارة للسيرة",
                                "Bu kaydı seçili özgeçmiş dilinde tamamlayın",
                              )}
                            </legend>
                            <label>
                              {t("Title", "العنوان", "Başlık")}
                              <input
                                name={`title-${item_id}`}
                                maxLength={200}
                                dir="auto"
                                defaultValue={
                                  config?.manualRecords?.[item_id]?.title
                                }
                              />
                            </label>
                            <label>
                              {t("Description", "الوصف", "Açıklama")}
                              <textarea
                                name={`manual-${item_id}`}
                                maxLength={2000}
                                dir="auto"
                                defaultValue={
                                  config?.manualRecords?.[item_id]?.summary
                                }
                              />
                            </label>
                            <label>
                              <input
                                type="checkbox"
                                name={`reviewed-${item_id}`}
                                defaultChecked={
                                  config?.manualRecords?.[item_id]?.reviewed
                                }
                              />
                              {t(
                                "I reviewed the text in this language",
                                "راجعت النص بهذه اللغة",
                                "Bu dildeki metni inceledim",
                              )}
                            </label>
                          </fieldset>
                        )}
                      </div>
                    ),
                )}
              </fieldset>
            )}
          </AdminForm>
        </section>
      )}
      {profile && selected.success && (
        <section className="admin-card">
          <h2>
            {t(
              "Actions and versions",
              "الإجراءات والإصدارات",
              "İşlemler ve sürümler",
            )}
          </h2>
          {profile.status !== "archived" && (
            <a
              className="ui-link"
              href={`${root}?id=${profile.id}&preview=draft`}
            >
              {t(
                "Preview saved draft",
                "معاينة المسودة المحفوظة",
                "Kaydedilmiş taslağı önizle",
              )}
            </a>
          )}
          {[
            [
              "duplicate",
              t("Duplicate profile", "تكرار السيرة", "Profili çoğalt"),
            ],
            profile.status === "archived"
              ? [
                  "restore",
                  t("Restore profile", "استعادة السيرة", "Profili geri yükle"),
                ]
              : [
                  "archive",
                  t("Archive profile", "أرشفة السيرة", "Profili arşivle"),
                ],
            ...(profile.status === "draft"
              ? [
                  [
                    "approve",
                    t(
                      "Approve saved draft",
                      "اعتماد المسودة المحفوظة",
                      "Kaydedilmiş taslağı onayla",
                    ),
                  ],
                ]
              : []),
          ].map(([value, label]) => (
            <AdminForm
              key={value}
              action={action}
              locale={locale}
              submit={label}
              secondary
            >
              <input type="hidden" name="action" value={value} />
              {identity}
            </AdminForm>
          ))}
          {allowDraftDeletion && factors.length > 0 && (
            <AdminForm
              action={deleteCvDraft.bind(null, locale)}
              locale={locale}
              secondary
              submit={t(
                "Permanently delete draft",
                "حذف المسودة نهائيًا",
                "Taslağı kalıcı olarak sil",
              )}
            >
              {identity}
              <DeleteConfirmation locale={locale} factors={factors} />
            </AdminForm>
          )}
          <ol>
            {selected.data.versions.map((version) => (
              <li key={version.id}>
                {t("Version", "الإصدار", "Sürüm")} {version.revision} ·{" "}
                {new Intl.DateTimeFormat(locale).format(
                  new Date(version.approved_at),
                )}
                {" · "}
                <a
                  className="ui-link"
                  href={`${root}?id=${profile.id}&preview=${version.id}`}
                >
                  {t("Preview", "معاينة", "Önizle")}
                </a>
                {" · "}
                {profile.status !== "archived" && (
                  <form
                    method="post"
                    action={`/api/owner/cv/${profile.id}/${version.id}`}
                  >
                    <button type="submit">
                      {t("Download PDF", "تنزيل PDF", "PDF indir")}
                    </button>
                    <button
                      type="submit"
                      formTarget="_blank"
                      formAction={`/api/owner/cv/${profile.id}/${version.id}?output=print`}
                    >
                      {t(
                        "Open PDF for printing",
                        "فتح PDF للطباعة",
                        "PDF'yi yazdırmak için aç",
                      )}
                    </button>
                  </form>
                )}
                {profile.status !== "archived" && (
                  <a
                    className="ui-link"
                    href={`/api/owner/cv/${profile.id}/${version.id}/docx`}
                    download
                  >
                    {t(
                      "Download Word (.docx)",
                      "تنزيل Word (.docx)",
                      "Word (.docx) indir",
                    )}
                  </a>
                )}
                {profile.status !== "archived" &&
                  [
                    [
                      "duplicate",
                      t(
                        "Duplicate version as draft",
                        "تكرار الإصدار كمسودة",
                        "Sürümü taslak olarak çoğalt",
                      ),
                    ],
                    [
                      "restore",
                      t(
                        "Restore version as draft",
                        "استعادة الإصدار كمسودة",
                        "Sürümü taslak olarak geri yükle",
                      ),
                    ],
                  ].map(([mode, label]) => (
                    <AdminForm
                      key={mode}
                      action={changeCvVersion.bind(null, locale)}
                      locale={locale}
                      submit={label}
                      secondary
                    >
                      {identity}
                      <input type="hidden" name="version" value={version.id} />
                      <input type="hidden" name="action" value={mode} />
                    </AdminForm>
                  ))}
                {version.asset && (
                  <a
                    className="ui-link"
                    href={`${root}?id=${profile.id}&share=${version.id}`}
                  >
                    {t("Manage sharing", "إدارة المشاركة", "Paylaşımı yönet")}
                  </a>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {shareAsset && (
        <>
          <VaultSharing
            locale={locale}
            id={shareAsset}
            image={false}
            canCreate={profile?.status !== "archived"}
            shares={shares}
          />
          <CvVerification
            locale={locale}
            asset={shareAsset}
            archived={profile?.status === "archived"}
          />
        </>
      )}
      {previewHtml && (
        <iframe
          title={t("CV preview", "معاينة السيرة", "Özgeçmiş önizlemesi")}
          className="admin-cv-preview"
          sandbox=""
          srcDoc={previewHtml}
        />
      )}
      {printable.success && printable.data.config.portrait && !picture && (
        <p role="status">
          {t(
            "The selected photograph is unavailable.",
            "الصورة المحددة غير متاحة.",
            "Seçilen fotoğraf kullanılamıyor.",
          )}
        </p>
      )}
    </>
  );
}
