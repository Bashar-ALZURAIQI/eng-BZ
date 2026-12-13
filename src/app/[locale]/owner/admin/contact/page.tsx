import { Suspense } from "react";
import { AdminIcon } from "../../../../../components/admin/admin-icon";
import {
  ContactWorkspace,
  ContactSections,
} from "../../../../../components/admin/contact-workspace";
import { EditorialOperation } from "../../../../../components/admin/editorial-controls";
import "../content/studio.css";
import "./communication.css";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { AdminForm } from "../../../../../components/admin/form";
import { ContactReplyComposer } from "../../../../../components/admin/contact-reply-fields";
import { adminRead } from "../../../../../lib/admin/data";
import { phrase, adminHref } from "../../../../../lib/admin/labels";
import {
  deliverContactReply,
  manageInquiry,
  saveInquiryWorkflow,
} from "../../../../../lib/admin/contact-actions";
import { contactTransport } from "../../../../../lib/integrations/contact-delivery";
import { inquiryCategories } from "../../../../../lib/integrations/contact";
import { ownerLocale } from "../../../../../lib/owner/pages";

const summary = z.object({
  id: z.uuid(),
  name: z.string(),
  subject: z.string(),
  category: z.string(),
  status: z.string(),
  created_at: z.iso.datetime({ offset: true }),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  follow_up_on: z.iso.date().nullable().default(null),
});
const detail = summary.extend({
  email: z.string(),
  body: z.string(),
  internal_note: z.string().default(""),
  workflow_revision: z.uuid().optional(),
});

type InboxProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
    id?: string;
    page?: string;
  }>;
};

export default async function ContactPage(props: InboxProps) {
  const locale = await ownerLocale(props.params);
  return (
    <Suspense
      fallback={
        <p className="studio-state" role="status">
          {phrase(
            locale,
            "Loading inbox…",
            "جارٍ تحميل الوارد…",
            "Gelen kutusu yükleniyor…",
          )}
        </p>
      }
    >
      <Inbox {...props} />
    </Suspense>
  );
}

async function Inbox({ params, searchParams }: InboxProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const query = await searchParams;
  const input = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const page =
    typeof query.page === "string" && /^[1-9][0-9]?$/.test(query.page)
      ? Number(query.page)
      : 1;
  const status =
    z
      .enum(["", "new", "read", "replied", "archived", "spam"])
      .safeParse(query.status ?? "").data ?? "";
  const category =
    z.enum(inquiryCategories).safeParse(query.category).data ?? "";
  const id = z.uuid().safeParse(query.id);
  const [inbox, focused] = await Promise.all([
    client.rpc("contact_inbox", {
      p_query: input,
      p_category: category,
      p_status: status,
      p_offset: (page - 1) * 20,
    }),
    id.success ? client.rpc("contact_detail", { p_id: id.data }) : null,
  ]);
  const records = z.array(summary).safeParse(inbox.data);
  const record = detail.safeParse(focused?.data).data;
  const transport = /^[a-f0-9]{64}$/.test(
    process.env.ENG_BZ_CONTACT_INTAKE_KEY ?? "",
  )
    ? contactTransport()
    : null;
  const historyResult = record
    ? z
        .array(
          z.object({
            id: z.uuid(),
            subject: z.string(),
            body: z.string(),
            status: z.enum([
              "queued",
              "accepted",
              "delivered",
              "failed",
              "unknown",
            ]),
            attempts: z.number().int().positive(),
            created_at: z.iso.datetime({ offset: true }).optional(),
            attempted_at: z.iso
              .datetime({ offset: true })
              .nullable()
              .optional(),
          }),
        )
        .safeParse(
          (await client.rpc("contact_reply_history", { p_message: record.id }))
            .data,
        )
    : null;
  const history = historyResult?.data ?? [];
  const root = adminHref(locale, "contact");
  const filters = new URLSearchParams({
    q: input,
    status,
    category,
    page: String(page),
  });
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const statuses = {
    new: t("Unread", "غير مقروء", "Okunmadı"),
    read: t("Read", "مقروء", "Okundu"),
    archived: t("Archived", "مؤرشف", "Arşivlendi"),
    replied: t("Replied", "تم الرد", "Yanıtlandı"),
    spam: t("Spam", "بريد مزعج", "İstenmeyen"),
  };
  const priorities = {
    low: t("Low", "منخفضة", "Düşük"),
    normal: t("Normal", "عادية", "Normal"),
    high: t("High", "مرتفعة", "Yüksek"),
  };
  const replyAllowed =
    record?.status !== "archived" && record?.status !== "spam";
  const statusLabel = (value: string) =>
    Object.hasOwn(statuses, value)
      ? statuses[value as keyof typeof statuses]
      : value;
  const categories = {
    professional: t("Professional", "مهني", "Mesleki"),
    employment: t("Employment", "التوظيف", "İstihdam"),
    research: t("Research", "البحث", "Araştırma"),
    academic_collaboration: t(
      "Academic collaboration",
      "التعاون الأكاديمي",
      "Akademik iş birliği",
    ),
    project_collaboration: t(
      "Project collaboration",
      "التعاون في المشاريع",
      "Proje iş birliği",
    ),
    general: t("General", "عام", "Genel"),
  };
  const all = t("All", "الكل", "Tümü");
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const format = new Intl.NumberFormat(locale);
  const icons: Record<string, string> = {
    "": "contact",
    new: "pendingReview",
    read: "ready",
    replied: "published",
    archived: "vault",
    spam: "security",
  };
  const retryLabel = t(
    "Retry reply",
    "إعادة محاولة الرد",
    "Yanıtı yeniden dene",
  );
  const delivery = {
    queued: t("Queued", "في قائمة الانتظار", "Kuyrukta"),
    accepted: t("Accepted by provider", "قبله المزوّد", "Sağlayıcı kabul etti"),
    delivered: t("Delivered", "تم التسليم", "Teslim edildi"),
    failed: t("Failed", "فشل", "Başarısız"),
    unknown: t("Delivery unknown", "التسليم غير مؤكد", "Teslimat belirsiz"),
  };
  const inboxPanel = (
    <section
      aria-label={t("Inquiry list", "قائمة الاستفسارات", "Mesaj listesi")}
    >
      <nav
        className="studio-categories communication-folders"
        aria-label={t("Message folders", "مجلدات الرسائل", "Mesaj klasörleri")}
      >
        {Object.entries({
          "": t("Inbox", "الوارد", "Gelen kutusu"),
          ...statuses,
        }).map(([value, label]) => (
          <a
            key={value}
            className="ui-link"
            aria-current={value === status ? "true" : undefined}
            href={`${root}?${new URLSearchParams({ q: input, status: value, category })}`}
          >
            <AdminIcon name={icons[value]} /> {label}
          </a>
        ))}
      </nav>
      <form method="get" className="admin-form communication-filters">
        <label>
          {t("Search inquiries", "البحث في الاستفسارات", "Mesajlarda ara")}
          <input type="search" name="q" maxLength={120} defaultValue={input} />
        </label>
        <label>
          {t("Status", "الحالة", "Durum")}
          <select name="status" defaultValue={status}>
            <option value="">{t("Inbox", "الوارد", "Gelen kutusu")}</option>
            {Object.entries(statuses).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Category", "الفئة", "Kategori")}
          <select name="category" defaultValue={category}>
            <option value="">{all}</option>
            {Object.entries(categories).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="ui-button">
          {t("Filter", "تصفية", "Filtrele")}
        </button>
      </form>
      {records.success && records.data.length ? (
        <ul className="admin-contact-threads">
          {records.data.map((entry) => (
            <li key={entry.id} data-unread={entry.status === "new"}>
              <a
                className="ui-link"
                aria-current={record?.id === entry.id ? "page" : undefined}
                href={`${root}?${filters}&id=${entry.id}#inquiry`}
              >
                <AdminIcon name={icons[entry.status] ?? "contact"} />
                <bdi>{entry.subject}</bdi>
              </a>
              <div className="studio-actions communication-meta">
                <bdi>{entry.name}</bdi>
                <span
                  className="studio-badge"
                  data-tone={
                    entry.status === "new" || entry.status === "spam"
                      ? "gold"
                      : "info"
                  }
                >
                  {statusLabel(entry.status)}
                </span>
                <span>
                  {categories[entry.category as keyof typeof categories] ?? all}
                </span>
                <span>{priorities[entry.priority]}</span>
              </div>
              {entry.follow_up_on && (
                <time dateTime={entry.follow_up_on}>{entry.follow_up_on}</time>
              )}
              <time className="admin-note" dateTime={entry.created_at}>
                {date.format(new Date(entry.created_at))}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">
          {records.success
            ? !input && !status && !category && page === 1
              ? t(
                  "The inbox is empty.",
                  "صندوق الوارد فارغ.",
                  "Gelen kutusu boş.",
                )
              : t(
                  "No matching inquiries",
                  "لا توجد استفسارات مطابقة",
                  "Eşleşen mesaj yok",
                )
            : t(
                "Inbox unavailable",
                "صندوق الوارد غير متاح",
                "Gelen kutusu kullanılamıyor",
              )}
        </p>
      )}
      <nav
        className="studio-switch communication-pages"
        aria-label={t("Pages", "الصفحات", "Sayfalar")}
      >
        {page > 1 && (
          <a
            className="ui-link"
            href={`${root}?${new URLSearchParams({ q: input, status, category, page: String(page - 1) })}`}
          >
            {t("Previous", "السابق", "Önceki")}
          </a>
        )}
        <bdi>{format.format(page)}</bdi>
        {records.success && records.data.length === 20 && page < 99 && (
          <a
            className="ui-link"
            href={`${root}?${new URLSearchParams({ q: input, status, category, page: String(page + 1) })}`}
          >
            {t("Next", "التالي", "Sonraki")}
          </a>
        )}
      </nav>
    </section>
  );
  const messagePanel = record ? (
    <article className="communication-message" id="inquiry">
      <h2>
        <bdi>{record.subject}</bdi>
      </h2>
      <p>
        <bdi>{record.name}</bdi>
        {" · "}
        <bdi dir="ltr">{record.email}</bdi>
        {" · "}
        {statusLabel(record.status)} ·{" "}
        {categories[record.category as keyof typeof categories] ?? all} ·{" "}
        {priorities[record.priority]} ·{" "}
        <time dateTime={record.created_at}>
          {date.format(new Date(record.created_at))}
        </time>
      </p>
      <ContactSections
        key={record.id}
        locale={locale}
        message={
          <>
            <p className="communication-text" dir="auto">
              {record.body}
            </p>
            <AdminForm
              locale={locale}
              action={manageInquiry.bind(null, locale)}
              submit={t("Save category", "حفظ الفئة", "Kategoriyi kaydet")}
            >
              <input type="hidden" name="id" value={record.id} />
              <input type="hidden" name="action" value="categorize" />
              <label>
                {t("Category", "الفئة", "Kategori")}
                <select required name="category" defaultValue={record.category}>
                  {Object.entries(categories).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </AdminForm>
            <div className="studio-actions">
              {(!replyAllowed
                ? [["restore", t("Restore", "استعادة", "Geri yükle")]]
                : [
                    ...(record.status === "new" || record.status === "read"
                      ? [
                          [
                            record.status === "new" ? "read" : "unread",
                            record.status === "new"
                              ? t(
                                  "Mark read",
                                  "تعيين كمقروء",
                                  "Okundu işaretle",
                                )
                              : t(
                                  "Mark unread",
                                  "تعيين كغير مقروء",
                                  "Okunmadı işaretle",
                                ),
                          ],
                        ]
                      : []),
                    ["archive", t("Archive", "أرشفة", "Arşivle")],
                    [
                      "spam",
                      t(
                        "Mark as spam",
                        "نقل إلى البريد المزعج",
                        "İstenmeyen olarak işaretle",
                      ),
                    ],
                  ]
              ).map(([action, label]) => (
                <AdminForm
                  key={action}
                  locale={locale}
                  action={manageInquiry.bind(null, locale)}
                  submit={label}
                  secondary
                >
                  <input type="hidden" name="id" value={record.id} />
                  <input type="hidden" name="action" value={action} />
                </AdminForm>
              ))}
            </div>
          </>
        }
        followUp={
          record.workflow_revision ? (
            <AdminForm
              key={record.workflow_revision}
              locale={locale}
              action={saveInquiryWorkflow.bind(null, locale)}
              submit={t(
                "Save follow-up and note",
                "حفظ المتابعة والملاحظة",
                "Takip ve notu kaydet",
              )}
            >
              <input type="hidden" name="id" value={record.id} />
              <input
                type="hidden"
                name="expected"
                value={record.workflow_revision}
              />
              <div className="admin-field-grid">
                <label>
                  {t("Priority", "الأولوية", "Öncelik")}
                  <select name="priority" defaultValue={record.priority}>
                    {Object.entries(priorities).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Follow-up date", "تاريخ المتابعة", "Takip tarihi")}
                  <input
                    name="followUp"
                    type="date"
                    min="2000-01-01"
                    max="2200-12-31"
                    defaultValue={record.follow_up_on ?? ""}
                  />
                </label>
              </div>
              <label>
                {t("Internal note", "ملاحظة داخلية", "Dahili not")}
                <textarea
                  name="note"
                  dir="auto"
                  rows={3}
                  maxLength={2000}
                  defaultValue={record.internal_note}
                />
              </label>
            </AdminForm>
          ) : (
            <p>
              {t(
                "Follow-up is unavailable.",
                "المتابعة غير متاحة.",
                "Takip kullanılamıyor.",
              )}
            </p>
          )
        }
        reply={
          <>
            {" "}
            <p>
              {transport?.mode === "synthetic"
                ? t(
                    "Email delivery uses the local test transport.",
                    "يستخدم إرسال البريد ناقل الاختبار المحلي.",
                    "E-posta yerel test taşıyıcısını kullanıyor.",
                  )
                : transport
                  ? t(
                      "Email transport is configured.",
                      "ناقل البريد مهيأ.",
                      "E-posta taşıyıcısı yapılandırıldı.",
                    )
                  : t(
                      "Email delivery is not configured.",
                      "إرسال البريد غير مهيأ.",
                      "E-posta gönderimi yapılandırılmadı.",
                    )}
            </p>
            {transport && replyAllowed && (
              <ContactReplyComposer
                key={record.id}
                locale={locale}
                recipient={record.email}
                message={record.id}
                initialId={randomUUID()}
                recordedIds={history.map(({ id }) => id)}
                action={deliverContactReply.bind(null, locale)}
              />
            )}
            <h3>{t("Reply history", "سجل الردود", "Yanıt geçmişi")}</h3>
            {historyResult?.success === false ? (
              <p role="status">
                {t(
                  "Reply history is unavailable.",
                  "سجل الردود غير متاح.",
                  "Yanıt geçmişi kullanılamıyor.",
                )}
              </p>
            ) : history.length === 0 ? (
              <p>
                {t("No replies yet.", "لا توجد ردود بعد.", "Henüz yanıt yok.")}
              </p>
            ) : (
              <ul className="communication-history">
                {history.map((entry) => (
                  <li key={entry.id}>
                    <p className="studio-actions">
                      <bdi>{entry.subject}</bdi>
                      <span
                        className="studio-badge"
                        data-tone={
                          entry.status === "delivered"
                            ? "success"
                            : entry.status === "accepted"
                              ? "info"
                              : "gold"
                        }
                      >
                        {delivery[entry.status]}
                      </span>
                    </p>
                    <p className="communication-meta">
                      {t("Attempts", "المحاولات", "Denemeler")} ·{" "}
                      {format.format(entry.attempts)}
                      {entry.attempted_at || entry.created_at ? (
                        <>
                          {" "}
                          ·{" "}
                          <time
                            dateTime={entry.attempted_at ?? entry.created_at}
                          >
                            {date.format(
                              new Date(
                                (entry.attempted_at ?? entry.created_at)!,
                              ),
                            )}
                          </time>
                        </>
                      ) : null}
                    </p>
                    <p className="communication-text" dir="auto">
                      {entry.body}
                    </p>
                    {transport &&
                      replyAllowed &&
                      entry.attempts < 5 &&
                      ["queued", "failed", "unknown"].includes(
                        entry.status,
                      ) && (
                        <EditorialOperation
                          locale={locale}
                          action={deliverContactReply.bind(null, locale)}
                          label={retryLabel}
                          confirmation={t(
                            "Retry delivery of this reply to the original recipient?",
                            "هل تريد إعادة محاولة تسليم هذا الرد إلى المستلم الأصلي؟",
                            "Bu yanıt özgün alıcıya tekrar gönderilsin mi?",
                          )}
                        >
                          <input
                            type="hidden"
                            name="message"
                            value={record.id}
                          />
                          <input
                            type="hidden"
                            name="replyId"
                            value={entry.id}
                          />
                          <input type="hidden" name="mode" value="retry" />
                        </EditorialOperation>
                      )}
                  </li>
                ))}
              </ul>
            )}
          </>
        }
      />
    </article>
  ) : (
    <section className="studio-state">
      <AdminIcon name="contact" />
      <p>
        {id.success
          ? t(
              "This inquiry is unavailable.",
              "هذا الاستفسار غير متاح.",
              "Bu mesaj kullanılamıyor.",
            )
          : t(
              "Select an inquiry to open its details.",
              "اختر استفسارًا لعرض تفاصيله.",
              "Ayrıntılarını görmek için bir mesaj seçin.",
            )}
      </p>
    </section>
  );
  const entries = records.data ?? [];
  return (
    <div className="editorial-studio communication-hub">
      <header className="b3-hero communication-header">
        <h1>{t("Contact Center", "مركز التواصل", "İletişim merkezi")}</h1>
      </header>
      {records.success && (
        <dl className="studio-metrics communication-metrics">
          {(
            [
              [
                "contact",
                t(
                  "Messages on this page",
                  "الرسائل في هذه الصفحة",
                  "Bu sayfadaki mesajlar",
                ),
                entries.length,
              ],
              [
                "pendingReview",
                t(
                  "Unread on this page",
                  "غير المقروءة في هذه الصفحة",
                  "Bu sayfadaki okunmamışlar",
                ),
                entries.filter((row) => row.status === "new").length,
              ],
              [
                "published",
                t(
                  "Replied on this page",
                  "تم الرد عليها في هذه الصفحة",
                  "Bu sayfada yanıtlananlar",
                ),
                entries.filter((row) => row.status === "replied").length,
              ],
            ] as const
          ).map(([icon, label, count]) => (
            <div key={icon}>
              <AdminIcon name={icon} />
              <dt>{label}</dt>
              <dd>{format.format(count)}</dd>
            </div>
          ))}
        </dl>
      )}
      <ContactWorkspace
        locale={locale}
        inbox={inboxPanel}
        message={messagePanel}
      />
    </div>
  );
}
