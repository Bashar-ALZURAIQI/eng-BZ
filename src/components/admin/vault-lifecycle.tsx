import { z } from "zod";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import {
  changeVaultLifecycle,
  deleteVaultOrphan,
} from "../../lib/vault/lifecycle-actions";
import { formatBytes, formatDate } from "../../lib/vault/labels";
import { AdminForm } from "./form";

const dependenciesShape = z.record(z.string(), z.number().int().positive());
const orphanShape = z.array(
  z.object({
    id: z.uuid(),
    bucket: z.string(),
    path: z.string(),
    bytes: z.number().nonnegative(),
    updatedAt: z.string(),
    eligible: z.boolean(),
  }),
);
type Factors = { id: string; friendly_name?: string }[];

export function DeleteConfirmation({
  locale,
  factors,
}: {
  locale: Locale;
  factors: Factors;
}) {
  return (
    <>
      <label>
        {phrase(
          locale,
          "Type DELETE to confirm",
          "اكتب DELETE للتأكيد",
          "Onaylamak için DELETE yazın",
        )}
        <input
          name="confirmation"
          maxLength={6}
          required
          autoComplete="off"
          dir="ltr"
        />
      </label>
      <label>
        {phrase(
          locale,
          "Authenticator",
          "تطبيق المصادقة",
          "Kimlik doğrulayıcı",
        )}
        <select name="factor" required>
          {factors.map((factor, index) => (
            <option key={factor.id} value={factor.id}>
              {factor.friendly_name ?? index + 1}
            </option>
          ))}
        </select>
      </label>
      <label>
        {phrase(
          locale,
          "New authenticator code",
          "رمز مصادقة جديد",
          "Yeni doğrulama kodu",
        )}
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          minLength={6}
          maxLength={6}
          required
          dir="ltr"
        />
      </label>
    </>
  );
}

export function VaultLifecycle({
  locale,
  id,
  expected,
  archived,
  pending,
  dependencies,
  factors,
}: {
  locale: Locale;
  id: string;
  expected: string;
  archived: boolean;
  pending: boolean;
  dependencies: unknown;
  factors: Factors;
}) {
  const parsed = dependenciesShape.safeParse(dependencies);
  const links = parsed.success ? Object.entries(parsed.data) : [];
  const action = changeVaultLifecycle.bind(null, locale, id);
  const label = pending
    ? phrase(
        locale,
        "Retry permanent deletion",
        "إعادة محاولة الحذف النهائي",
        "Kalıcı silmeyi yeniden dene",
      )
    : phrase(
        locale,
        "Permanently delete file",
        "حذف الملف نهائيًا",
        "Dosyayı kalıcı olarak sil",
      );
  return (
    <section className="admin-card">
      <h2>
        {phrase(
          locale,
          "Archive and deletion",
          "الأرشفة والحذف",
          "Arşiv ve silme",
        )}
      </h2>
      {!pending && (
        <AdminForm
          action={action}
          locale={locale}
          secondary
          submit={
            archived
              ? phrase(
                  locale,
                  "Restore archived file",
                  "استعادة الملف المؤرشف",
                  "Arşivlenen dosyayı geri yükle",
                )
              : phrase(locale, "Archive file", "أرشفة الملف", "Dosyayı arşivle")
          }
        >
          <input
            type="hidden"
            name="action"
            value={archived ? "restore" : "archive"}
          />
          <input type="hidden" name="expected" value={expected} />
        </AdminForm>
      )}
      {archived && links.length > 0 && (
        <>
          <p>
            {phrase(
              locale,
              "Remove or replace these references before deletion.",
              "أزل هذه المراجع أو استبدلها قبل الحذف.",
              "Silmeden önce bu başvuruları kaldırın veya değiştirin.",
            )}
          </p>
          <ul>
            {links.map(([name, count]) => (
              <li key={name}>
                <bdi>{name}</bdi> · {count}
              </li>
            ))}
          </ul>
        </>
      )}
      {archived &&
        parsed.success &&
        links.length === 0 &&
        factors.length > 0 && (
          <details>
            <summary>{label}</summary>
            <AdminForm action={action} locale={locale} secondary submit={label}>
              <input type="hidden" name="action" value="delete" />
              <input type="hidden" name="expected" value={expected} />
              <DeleteConfirmation locale={locale} factors={factors} />
            </AdminForm>
          </details>
        )}
    </section>
  );
}

export function VaultOrphans({
  locale,
  entries,
  factors,
}: {
  locale: Locale;
  entries: unknown;
  factors: Factors;
}) {
  const result = orphanShape.safeParse(entries);
  if (!result.success || !result.data.length) return null;
  return (
    <section className="admin-card">
      <h2>
        {phrase(
          locale,
          "Storage reconciliation",
          "تسوية التخزين",
          "Depolama mutabakatı",
        )}
      </h2>
      {result.data.map((object) => (
        <details key={object.id}>
          <summary>
            <bdi>
              {object.bucket}/{object.path}
            </bdi>
          </summary>
          <p>
            {formatBytes(locale, object.bytes)} ·{" "}
            {formatDate(locale, object.updatedAt)}
          </p>
          {object.eligible && factors.length > 0 ? (
            <AdminForm
              locale={locale}
              action={deleteVaultOrphan.bind(null, locale)}
              secondary
              submit={phrase(
                locale,
                "Remove orphaned object",
                "حذف كائن التخزين اليتيم",
                "Sahipsiz nesneyi sil",
              )}
            >
              <input type="hidden" name="id" value={object.id} />
              <DeleteConfirmation locale={locale} factors={factors} />
            </AdminForm>
          ) : (
            <p>
              {phrase(
                locale,
                "This object is not ready for removal.",
                "هذا الكائن غير جاهز للحذف.",
                "Bu nesne silinmeye hazır değil.",
              )}
            </p>
          )}
        </details>
      ))}
    </section>
  );
}
