import { z } from "zod";
import { randomUUID } from "node:crypto";
import { AdminForm } from "../../../../../components/admin/form";
import { adminRead } from "../../../../../lib/admin/data";
import { phrase, adminHref } from "../../../../../lib/admin/labels";
import {
  deliverContactReply,
  manageInquiry,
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
});
const detail = summary.extend({ email: z.string(), body: z.string() });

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
      .enum(["", "new", "read", "replied", "archived"])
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
  };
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
  return (
    <>
      <header className="admin-heading">
        <h1>{t("Contact Center", "مركز التواصل", "İletişim merkezi")}</h1>
      </header>
      <section className="admin-card">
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
          <ul>
            {records.data.map((entry) => (
              <li key={entry.id}>
                <a
                  className="ui-link"
                  href={`${root}?${filters}&id=${entry.id}`}
                >
                  <bdi>{entry.subject}</bdi>
                </a>
                {" · "}
                <bdi>{entry.name}</bdi>
                {" · "}
                {statusLabel(entry.status)}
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
        <article className="admin-card">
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
          {(record.status === "archived"
            ? [["restore", t("Restore", "استعادة", "Geri yükle")]]
            : [
                [
                  record.status === "new" ? "read" : "unread",
                  record.status === "new"
                    ? t("Mark read", "تعيين كمقروء", "Okundu işaretle")
                    : t("Mark unread", "تعيين كغير مقروء", "Okunmadı işaretle"),
                ],
                ["archive", t("Archive", "أرشفة", "Arşivle")],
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
            record.status !== "archived" && (
              <AdminForm
                locale={locale}
                action={deliverContactReply.bind(null, locale)}
                submit={t("Send reply", "إرسال الرد", "Yanıtı gönder")}
              >
                <input type="hidden" name="message" value={record.id} />
                <input type="hidden" name="replyId" value={randomUUID()} />
                <input type="hidden" name="mode" value="send" />
                <label>
                  {t("Subject", "الموضوع", "Konu")}
                  <input name="subject" required maxLength={200} />
                </label>
                <label>
                  {t("Message", "الرسالة", "Mesaj")}
                  <textarea name="body" required maxLength={8000} rows={5} />
                </label>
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
                    style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  >
                    {entry.body}
                  </p>
                  {transport &&
                    record.status !== "archived" &&
                    entry.attempts < 5 &&
                    ["queued", "failed", "unknown"].includes(entry.status) && (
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
                        <input type="hidden" name="message" value={record.id} />
                        <input type="hidden" name="replyId" value={entry.id} />
                        <input type="hidden" name="mode" value="retry" />
                      </AdminForm>
                    )}
                </li>
              ))}
            </ul>
          )}
        </article>
      )}
    </>
  );
}
