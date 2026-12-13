import { z } from "zod";
import { randomUUID } from "node:crypto";
import { AdminForm } from "../../../../../components/admin/form";
import { ContactReplyFields } from "../../../../../components/admin/contact-reply-fields";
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

export default async function Inbox({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
    id?: string;
    page?: string;
  }>;
}) {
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
  const history = record
    ? (z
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
          }),
        )
        .safeParse(
          (await client.rpc("contact_reply_history", { p_message: record.id }))
            .data,
        ).data ?? [])
    : [];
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
  return (
    <>
      <header className="admin-heading">
        <h1>{t("Contact Center", "مركز التواصل", "İletişim merkezi")}</h1>
      </header>
      <nav
        className="admin-inline"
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
            {label}
          </a>
        ))}
      </nav>
      <div className="admin-contact-workspace">
        <section
          className="admin-card admin-contact-list"
          aria-label={t("Inquiry list", "قائمة الاستفسارات", "Mesaj listesi")}
        >
          <form method="get" className="admin-form">
            <label>
              {t("Search inquiries", "البحث في الاستفسارات", "Mesajlarda ara")}
              <input
                type="search"
                name="q"
                maxLength={120}
                defaultValue={input}
              />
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
                <li key={entry.id}>
                  <a
                    className="ui-link"
                    aria-current={record?.id === entry.id ? "page" : undefined}
                    href={`${root}?${filters}&id=${entry.id}#inquiry`}
                  >
                    <bdi>{entry.subject}</bdi>
                  </a>
                  {" · "}
                  <bdi>{entry.name}</bdi>
                  {" · "}
                  {statusLabel(entry.status)}
                  {entry.priority === "high" && <> · {priorities.high}</>}
                  {entry.follow_up_on && (
                    <time dateTime={entry.follow_up_on}>
                      {entry.follow_up_on}
                    </time>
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
                ? t(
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
          {page > 1 && (
            <a
              className="ui-link"
              href={`${root}?${new URLSearchParams({ q: input, status, category, page: String(page - 1) })}`}
            >
              {t("Previous", "السابق", "Önceki")}
            </a>
          )}
          {records.success && records.data.length === 20 && (
            <a
              className="ui-link"
              href={`${root}?${new URLSearchParams({ q: input, status, category, page: String(page + 1) })}`}
            >
              {t("Next", "التالي", "Sonraki")}
            </a>
          )}
        </section>
        {record && (
          <article className="admin-card admin-contact-detail" id="inquiry">
            <h2>
              <bdi>{record.subject}</bdi>
            </h2>
            <p>
              <bdi>{record.name}</bdi>
              {" · "}
              <bdi>{record.email}</bdi>
              {" · "}
              {statusLabel(record.status)}
            </p>
            <p
              style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
              dir="auto"
            >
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
            {(!replyAllowed
              ? [["restore", t("Restore", "استعادة", "Geri yükle")]]
              : [
                  ...(record.status === "new" || record.status === "read"
                    ? [
                        [
                          record.status === "new" ? "read" : "unread",
                          record.status === "new"
                            ? t("Mark read", "تعيين كمقروء", "Okundu işaretle")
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
            {record.workflow_revision && (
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
            )}
            <h3>{t("Reply", "الرد", "Yanıt")}</h3>
            {!transport ? (
              <p>
                {t(
                  "Email delivery is not configured.",
                  "إرسال البريد غير مهيأ.",
                  "E-posta gönderimi yapılandırılmadı.",
                )}
              </p>
            ) : (
              replyAllowed && (
                <AdminForm
                  locale={locale}
                  action={deliverContactReply.bind(null, locale)}
                  submit={t("Send reply", "إرسال الرد", "Yanıtı gönder")}
                >
                  <input type="hidden" name="message" value={record.id} />
                  <input type="hidden" name="replyId" value={randomUUID()} />
                  <input type="hidden" name="mode" value="send" />
                  <ContactReplyFields locale={locale} />
                </AdminForm>
              )
            )}
            {history.length > 0 && (
              <ul>
                {history.map((entry) => (
                  <li key={entry.id}>
                    <p>
                      <bdi>{entry.subject}</bdi>
                      {" · "}
                      {
                        {
                          queued: t("Queued", "في قائمة الانتظار", "Kuyrukta"),
                          accepted: t(
                            "Accepted by provider",
                            "قبله المزوّد",
                            "Sağlayıcı kabul etti",
                          ),
                          delivered: t(
                            "Delivered",
                            "تم التسليم",
                            "Teslim edildi",
                          ),
                          failed: t("Failed", "فشل", "Başarısız"),
                          unknown: t(
                            "Delivery unknown",
                            "التسليم غير مؤكد",
                            "Teslimat belirsiz",
                          ),
                        }[entry.status]
                      }
                    </p>
                    <p
                      dir="auto"
                      style={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {entry.body}
                    </p>
                    {transport &&
                      replyAllowed &&
                      entry.attempts < 5 &&
                      ["queued", "failed", "unknown"].includes(
                        entry.status,
                      ) && (
                        <AdminForm
                          locale={locale}
                          action={deliverContactReply.bind(null, locale)}
                          submit={t(
                            "Retry reply",
                            "إعادة محاولة الرد",
                            "Yanıtı yeniden dene",
                          )}
                          secondary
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
                        </AdminForm>
                      )}
                  </li>
                ))}
              </ul>
            )}
          </article>
        )}
        {!record && (
          <section
            className="admin-card"
            aria-label={t(
              "Inquiry detail",
              "تفاصيل الاستفسار",
              "Mesaj ayrıntısı",
            )}
          >
            <p>
              {t(
                "Select an inquiry to open its details.",
                "اختر استفسارًا لعرض تفاصيله.",
                "Ayrıntılarını görmek için bir mesaj seçin.",
              )}
            </p>
          </section>
        )}
      </div>
    </>
  );
}
