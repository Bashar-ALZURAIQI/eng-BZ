"use client";

import { useActionState } from "react";
import { z } from "zod";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { formatDate } from "../../lib/vault/labels";
import {
  createVaultShare,
  revokeVaultShare,
} from "../../lib/vault/share-actions";
import { AdminFeedback, AdminForm } from "./form";

const linksShape = z.array(
  z.object({
    id: z.uuid(),
    access: z.enum(["view", "download"]),
    expires_at: z.string(),
    revoked_at: z.string().nullable(),
    max_redemptions: z.number().nullable(),
    redemption_count: z.number(),
    recipient_restricted: z.boolean(),
    recent_redemptions: z.array(z.string()),
  }),
);

export function VaultSharing({
  locale,
  id,
  canCreate,
  image,
  shares,
}: {
  locale: Locale;
  id: string;
  canCreate: boolean;
  image: boolean;
  shares: unknown;
}) {
  const [result, run, pending] = useActionState(
    createVaultShare.bind(null, locale, id),
    {},
  );
  const links = linksShape.safeParse(shares);
  const view = phrase(locale, "View", "عرض", "Görüntüle");
  const download = phrase(locale, "Download", "تنزيل", "İndir");
  return (
    <section className="admin-card">
      <h2>
        {phrase(
          locale,
          "Restricted sharing",
          "المشاركة المقيّدة",
          "Kısıtlı paylaşım",
        )}
      </h2>
      {canCreate && (
        <form action={run} className="admin-form">
          <label htmlFor="vault-share-access">
            {phrase(locale, "Access", "الوصول", "Erişim")}
          </label>
          <select
            id="vault-share-access"
            name="access"
            defaultValue={image ? "view" : "download"}
          >
            {image && <option value="view">{view}</option>}
            <option value="download">{download}</option>
          </select>
          <label>
            {phrase(
              locale,
              "Expires after (hours)",
              "تنتهي صلاحيته بعد (ساعات)",
              "Geçerlilik süresi (saat)",
            )}
            <input
              type="number"
              name="hours"
              min={1}
              max={720}
              defaultValue={24}
              required
            />
          </label>
          <label>
            {phrase(
              locale,
              "Optional redemption limit",
              "حد الاستخدام الاختياري",
              "İsteğe bağlı kullanım sınırı",
            )}
            <input type="number" name="limit" min={1} max={10000} />
          </label>
          <label>
            {phrase(
              locale,
              "Optional verified recipient account ID",
              "معرّف حساب المستلم الموثّق (اختياري)",
              "Doğrulanmış alıcı hesap kimliği (isteğe bağlı)",
            )}
            <input
              name="recipient"
              maxLength={36}
              autoComplete="off"
              dir="ltr"
            />
          </label>
          <button className="ui-button" type="submit" disabled={pending}>
            {phrase(locale, "Create link", "إنشاء رابط", "Bağlantı oluştur")}
          </button>
          <AdminFeedback locale={locale} result={result} />
          {result.url && (
            <label>
              {phrase(
                locale,
                "Copy this link now. It is shown once.",
                "انسخ هذا الرابط الآن. يُعرض مرة واحدة.",
                "Bu bağlantıyı şimdi kopyalayın. Yalnızca bir kez gösterilir.",
              )}
              <input
                value={result.url}
                readOnly
                dir="ltr"
                onFocus={(event) => event.target.select()}
              />
            </label>
          )}
        </form>
      )}
      {links.success &&
        links.data.map((link) => (
          <div key={link.id}>
            <h3>
              {link.access === "view" ? view : download} ·{" "}
              {formatDate(locale, link.expires_at)}
            </h3>
            <p>
              {phrase(locale, "Redemptions", "مرات الاستخدام", "Kullanımlar")}{" "}
              {link.redemption_count}
              {link.max_redemptions === null
                ? ""
                : ` / ${link.max_redemptions}`}
              {link.recipient_restricted &&
                ` · ${phrase(locale, "Verified recipient", "مستلم موثّق", "Doğrulanmış alıcı")}`}
            </p>
            {link.recent_redemptions.length > 0 && (
              <details>
                <summary>
                  {phrase(
                    locale,
                    "Recent redemptions",
                    "الاستخدامات الأخيرة",
                    "Son kullanımlar",
                  )}
                </summary>
                <ul>
                  {link.recent_redemptions.map((date, index) => (
                    <li key={`${date}-${index}`}>{formatDate(locale, date)}</li>
                  ))}
                </ul>
              </details>
            )}
            {link.revoked_at ? (
              <p>{phrase(locale, "Revoked", "ملغى", "İptal edildi")}</p>
            ) : (
              <AdminForm
                locale={locale}
                action={revokeVaultShare.bind(null, locale, id)}
                submit={phrase(
                  locale,
                  "Revoke link",
                  "إلغاء الرابط",
                  "Bağlantıyı iptal et",
                )}
                secondary
              >
                <input type="hidden" name="id" value={link.id} />
              </AdminForm>
            )}
          </div>
        ))}
    </section>
  );
}
