import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminForm } from "../../../../../../components/admin/form";
import { VaultReview } from "../../../../../../components/admin/vault-review";
import { VaultSharing } from "../../../../../../components/admin/vault-sharing";
import { VaultLifecycle } from "../../../../../../components/admin/vault-lifecycle";
import { VaultDocumentRendition } from "../../../../../../components/admin/vault-rendition";
import { adminRead } from "../../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";
import {
  generateVaultDerivative,
  renameVaultAsset,
} from "../../../../../../lib/vault/actions";
import { readVaultDetails } from "../../../../../../lib/vault/data";
import { authorizePdfAttachment } from "../../../../../../lib/vault/document-release";
import { readVaultDerivativeSource } from "../../../../../../lib/vault/derivatives";
import { readVaultDocumentSource } from "../../../../../../lib/vault/renditions";
import {
  formatBytes,
  formatDate,
  vaultKinds,
  vaultLabel,
  vaultScan,
  vaultStatuses,
  vaultValidation,
} from "../../../../../../lib/vault/labels";

export default async function VaultAsset({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const locale = await ownerLocale(params);
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { client } = await adminRead(locale);
  const [details, dependencies] = await Promise.all([
    readVaultDetails(client, id.data),
    client.rpc("admin_vault_dependencies", { p_id: id.data }),
  ]);
  if (!details) notFound();
  const { asset } = details;
  const isImage = asset.mimeType.startsWith("image/");
  const isPdf = asset.mimeType === "application/pdf";
  const isPdfRendition =
    isPdf &&
    !asset.isOriginal &&
    (asset.derivativePreset === "pdf-prepared-v1" ||
      asset.derivativePreset === "pdf-unchanged-v1");
  const derivative =
    isImage && asset.isOriginal && asset.status === "approved"
      ? await readVaultDerivativeSource(client, asset.id)
      : null;
  const documentSource =
    isPdf && asset.isOriginal && asset.status === "approved"
      ? await readVaultDocumentSource(client, asset.id)
      : null;
  const alt =
    details.translations.find((entry) => entry.locale === locale)?.altText ??
    asset.filename ??
    "";
  const deleting = asset.validationState === "deletion_pending";
  const factors =
    asset.status === "archived"
      ? ((await client.auth.mfa.listFactors()).data?.totp.filter(
          (factor) => factor.status === "verified",
        ) ?? [])
      : [];
  const shares = asset.derivativeOf
    ? (await client.rpc("admin_asset_shares", { p_asset: asset.id })).data
    : null;

  return (
    <>
      <header className="admin-heading">
        <div>
          <h1>
            <bdi>{asset.filename || asset.id.slice(0, 8)}</bdi>
          </h1>
          <p className="admin-note">
            {vaultLabel(locale, vaultKinds, asset.kind)} ·{" "}
            {formatBytes(locale, asset.byteSize)} ·{" "}
            {vaultLabel(locale, vaultValidation, asset.validationState)}
          </p>
        </div>
        <a className="ui-link" href={adminHref(locale, "vault")}>
          {phrase(locale, "Back to Vault", "العودة إلى الخزنة", "Kasaya dön")}
        </a>
      </header>

      <section
        className="admin-card vault-detail"
        aria-labelledby="vault-preview-title"
      >
        <h2 id="vault-preview-title">
          {phrase(locale, "Secure preview", "معاينة آمنة", "Güvenli önizleme")}
        </h2>
        {isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="vault-preview"
            src={`/api/owner/vault/${asset.id}/preview`}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <p className="admin-note">
            {isPdfRendition
              ? phrase(
                  locale,
                  "PDF renditions have no inline preview. Download this prepared copy only when you intend to review it.",
                  "لا تتوفر معاينة مضمّنة لنسخ PDF. نزّل هذه النسخة المُعدّة فقط عندما تنوي مراجعتها.",
                  "PDF türevlerinin satır içi önizlemesi yok. Bu hazırlanmış kopyayı yalnızca incelemek istediğinizde indirin.",
                )
              : phrase(
                  locale,
                  "PDF files have no inline preview. Download the original only when you intend to review it.",
                  "لا تتوفر معاينة مضمّنة لملفات PDF. نزّل الأصل فقط عندما تنوي مراجعته.",
                  "PDF dosyalarının satır içi önizlemesi yok. Orijinali yalnızca incelemek istediğinizde indirin.",
                )}
          </p>
        )}
        <div className="admin-inline">
          <a
            className="ui-button ui-button--outline"
            href={`/api/owner/vault/${asset.id}/download`}
            download
          >
            {asset.isOriginal
              ? phrase(
                  locale,
                  "Download original",
                  "تنزيل الأصل",
                  "Orijinali indir",
                )
              : isPdf
                ? phrase(
                    locale,
                    "Download PDF rendition",
                    "تنزيل نسخة PDF",
                    "PDF türevini indir",
                  )
                : phrase(locale, "Download WebP", "تنزيل WebP", "WebP indir")}
          </a>
          <span className="admin-note">
            {phrase(
              locale,
              "Delivered as an attachment. The object path is never exposed.",
              "يُسلَّم كمرفق. لا يُكشف مسار الكائن أبدًا.",
              "Ek olarak teslim edilir. Nesne yolu hiçbir zaman gösterilmez.",
            )}
          </span>
        </div>
      </section>

      {documentSource && (
        <VaultDocumentRendition
          locale={locale}
          sourceId={asset.id}
          existing={documentSource.renditions}
        />
      )}

      {isPdfRendition && asset.derivativeOf && (
        <section className="admin-card" aria-labelledby="vault-source-title">
          <h2 id="vault-source-title">
            {phrase(
              locale,
              "Prepared rendition",
              "نسخة مُعدّة",
              "Hazırlanmış türev",
            )}
          </h2>
          <p className="admin-note">
            {asset.derivativePreset === "pdf-prepared-v1"
              ? phrase(
                  locale,
                  "This is a separately prepared or redacted copy. The system does not verify the redaction, metadata or malware state.",
                  "هذه نسخة مُعدّة أو منقّحة بشكل منفصل. لا يتحقق النظام من التنقيح أو البيانات الوصفية أو حالة البرمجيات الخبيثة.",
                  "Bu ayrıca hazırlanmış veya düzenlenmiş bir kopyadır. Sistem düzenlemeyi, üst verileri veya kötü amaçlı yazılım durumunu doğrulamaz.",
                )
              : phrase(
                  locale,
                  "This is recorded as an unchanged copy. The system does not verify that it matches the original byte for byte.",
                  "هذه مسجّلة كنسخة دون تغيير. لا يتحقق النظام من مطابقتها للأصل بايتًا ببايت.",
                  "Bu, değiştirilmemiş bir kopya olarak kaydedilir. Sistem orijinalle bayt bayt eşleştiğini doğrulamaz.",
                )}
          </p>
          <a
            className="ui-link"
            href={`${adminHref(locale, "vault")}/${asset.derivativeOf}`}
          >
            {phrase(
              locale,
              "Open the private original",
              "فتح الأصل الخاص",
              "Özel orijinali aç",
            )}
          </a>
        </section>
      )}

      {derivative && (
        <section
          className="admin-card vault-detail"
          aria-labelledby="vault-derivative-title"
        >
          <h2 id="vault-derivative-title">
            {phrase(
              locale,
              "WebP derivative",
              "نسخة WebP مشتقة",
              "WebP türevi",
            )}
          </h2>
          {derivative.registered ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="vault-preview"
                src={`/api/owner/vault/${derivative.derivativeId}/preview`}
                alt={phrase(
                  locale,
                  "Private derivative preview",
                  "معاينة خاصة للنسخة المشتقة",
                  "Özel türev önizlemesi",
                )}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              <a
                className="ui-link"
                href={`/api/owner/vault/${derivative.derivativeId}/download`}
                download
              >
                {phrase(
                  locale,
                  "Download private derivative",
                  "تنزيل النسخة المشتقة الخاصة",
                  "Özel türevi indir",
                )}
              </a>
              <a
                className="ui-link"
                href={
                  adminHref(locale, "vault") + "/" + derivative.derivativeId
                }
              >
                {phrase(
                  locale,
                  "Review private derivative",
                  "مراجعة النسخة المشتقة الخاصة",
                  "Özel türevi incele",
                )}
              </a>
            </>
          ) : (
            <AdminForm
              action={generateVaultDerivative.bind(null, locale)}
              locale={locale}
              submit={phrase(
                locale,
                "Generate private WebP",
                "إنشاء نسخة WebP خاصة",
                "Özel WebP oluştur",
              )}
              secondary
            >
              <input type="hidden" name="id" value={asset.id} />
            </AdminForm>
          )}
        </section>
      )}

      <section className="admin-card" aria-labelledby="vault-meta-title">
        <h2 id="vault-meta-title">
          {phrase(locale, "Metadata", "البيانات الوصفية", "Üst veriler")}
        </h2>
        <dl className="admin-metrics">
          <div>
            <dt>{phrase(locale, "Category", "الفئة", "Kategori")}</dt>
            <dd>{vaultLabel(locale, vaultKinds, asset.kind)}</dd>
          </div>
          <div>
            <dt>{phrase(locale, "MIME type", "نوع MIME", "MIME türü")}</dt>
            <dd dir="ltr">{asset.mimeType}</dd>
          </div>
          {asset.derivativePreset === "pdf-prepared-v1" ||
          asset.derivativePreset === "pdf-unchanged-v1" ? (
            <div>
              <dt>
                {phrase(locale, "Rendition type", "نوع النسخة", "Türev türü")}
              </dt>
              <dd>
                {asset.derivativePreset === "pdf-prepared-v1"
                  ? phrase(
                      locale,
                      "Prepared or redacted",
                      "مُعدّة أو منقّحة",
                      "Hazırlanmış veya düzenlenmiş",
                    )
                  : phrase(
                      locale,
                      "Unchanged copy",
                      "نسخة دون تغيير",
                      "Değiştirilmemiş kopya",
                    )}
              </dd>
            </div>
          ) : null}
          <div>
            <dt>{phrase(locale, "Dimensions", "الأبعاد", "Boyutlar")}</dt>
            <dd>
              {asset.width && asset.height
                ? `${asset.width} × ${asset.height}`
                : "—"}
            </dd>
          </div>
          <div>
            <dt>
              {phrase(
                locale,
                "Publication state",
                "حالة النشر",
                "Yayın durumu",
              )}
            </dt>
            <dd>{vaultLabel(locale, vaultStatuses, asset.status)}</dd>
          </div>
          <div>
            <dt>
              {phrase(
                locale,
                "Review state",
                "حالة المراجعة",
                "İnceleme durumu",
              )}
            </dt>
            <dd>
              {vaultLabel(locale, vaultValidation, asset.validationState)}
            </dd>
          </div>
          <div>
            <dt>
              {phrase(
                locale,
                "Malware scan",
                "فحص البرمجيات الخبيثة",
                "Kötü amaçlı yazılım taraması",
              )}
            </dt>
            <dd>{vaultLabel(locale, vaultScan, asset.scanState)}</dd>
          </div>
          <div>
            <dt>{phrase(locale, "Created", "أُنشئ", "Oluşturuldu")}</dt>
            <dd>
              <time dateTime={asset.createdAt}>
                {formatDate(locale, asset.createdAt)}
              </time>
            </dd>
          </div>
          <div>
            <dt>{phrase(locale, "Updated", "حُدّث", "Güncellendi")}</dt>
            <dd>
              <time dateTime={asset.updatedAt}>
                {formatDate(locale, asset.updatedAt)}
              </time>
            </dd>
          </div>
        </dl>
        <p className="admin-note">
          {phrase(
            locale,
            "SHA-256 is recorded at upload for reference only. No scanner is connected, so scan state is unavailable.",
            "تُسجَّل بصمة SHA-256 عند الرفع للرجوع فقط. لا يوجد فاحص متصل، لذا حالة الفحص غير متاحة.",
            "SHA-256 yalnızca başvuru için kaydedilir. Tarayıcı bağlı değil, tarama durumu kullanılamıyor.",
          )}
        </p>
        <p className="admin-note">
          {phrase(
            locale,
            `Dependencies: ${details.dependencies.content} content link(s), ${details.dependencies.documents} document(s), ${details.dependencies.shares} share link(s), ${details.dependencies.portraitOriginal + details.dependencies.portraitDerivative} portrait binding(s).`,
            `التبعيات: ${details.dependencies.content} ربط محتوى، ${details.dependencies.documents} مستند، ${details.dependencies.shares} رابط مشاركة، ${details.dependencies.portraitOriginal + details.dependencies.portraitDerivative} ربط صورة شخصية.`,
            `Bağımlılıklar: ${details.dependencies.content} içerik bağlantısı, ${details.dependencies.documents} belge, ${details.dependencies.shares} paylaşım bağlantısı, ${details.dependencies.portraitOriginal + details.dependencies.portraitDerivative} portre bağı.`,
          )}
        </p>
      </section>

      {asset.isOriginal && (
        <section className="admin-card" aria-labelledby="vault-edit-title">
          <h2 id="vault-edit-title">
            {phrase(
              locale,
              "Edit display metadata",
              "تعديل البيانات المعروضة",
              "Görünen üst verileri düzenle",
            )}
          </h2>
          <AdminForm
            action={renameVaultAsset.bind(null, locale)}
            locale={locale}
            submit={phrase(locale, "Save name", "حفظ الاسم", "Adı kaydet")}
            secondary
          >
            <input type="hidden" name="id" value={asset.id} />
            <input type="hidden" name="expected" value={asset.updatedAt} />
            <label>
              {phrase(
                locale,
                "Display file name",
                "اسم الملف المعروض",
                "Görünen dosya adı",
              )}
              <input
                name="filename"
                required
                maxLength={255}
                defaultValue={asset.filename ?? ""}
              />
            </label>
            <p className="admin-note">
              {phrase(
                locale,
                "Renaming never changes the private storage path or the file contents.",
                "إعادة التسمية لا تغيّر مسار التخزين الخاص أو محتوى الملف.",
                "Yeniden adlandırma özel depolama yolunu veya dosya içeriğini değiştirmez.",
              )}
            </p>
          </AdminForm>
        </section>
      )}

      <section
        className="admin-card"
        aria-labelledby="vault-translations-title"
      >
        <h2 id="vault-translations-title">
          {phrase(
            locale,
            "Localized metadata",
            "البيانات المترجمة",
            "Yerelleştirilmiş üst veriler",
          )}
        </h2>
        {details.translations.length === 0 ? (
          <p className="admin-note">
            {phrase(
              locale,
              "No localized alt text or captions yet. Editorial translations are entered manually.",
              "لا يوجد نص بديل أو تعليق مترجم بعد. تُدخل الترجمات التحريرية يدويًا.",
              "Henüz yerelleştirilmiş alternatif metin veya başlık yok. Editoryal çeviriler elle girilir.",
            )}
          </p>
        ) : (
          <div className="admin-table" tabIndex={0} role="region">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    {phrase(locale, "Language", "اللغة", "Dil")}
                  </th>
                  <th scope="col">
                    {phrase(
                      locale,
                      "Alt text",
                      "النص البديل",
                      "Alternatif metin",
                    )}
                  </th>
                  <th scope="col">
                    {phrase(locale, "Caption", "التعليق", "Başlık")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {details.translations.map((entry) => (
                  <tr key={entry.locale}>
                    <th scope="row">{entry.locale.toUpperCase()}</th>
                    <td>{entry.altText || "—"}</td>
                    <td>{entry.caption || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card" aria-labelledby="vault-review-title">
        <h2 id="vault-review-title">
          {phrase(locale, "Owner review", "مراجعة المالك", "Sahip incelemesi")}
        </h2>
        <p className="admin-note">
          {phrase(
            locale,
            "Approval records your review decision. It never publishes the file or changes its private visibility.",
            "يسجّل الاعتماد قرار مراجعتك. لا ينشر الملف ولا يغيّر رؤيته الخاصة.",
            "Onay, inceleme kararınızı kaydeder. Dosyayı yayınlamaz veya özel görünürlüğünü değiştirmez.",
          )}
        </p>
        {deleting ? (
          <p className="admin-feedback" role="status">
            {phrase(
              locale,
              "This file is pending deletion and cannot be reviewed.",
              "هذا الملف بانتظار الحذف ولا يمكن مراجعته.",
              "Bu dosya silme bekliyor ve incelenemez.",
            )}
          </p>
        ) : (
          <VaultReview
            locale={locale}
            id={asset.id}
            expected={asset.updatedAt}
            current={{
              status: asset.status,
              validationState: asset.validationState,
            }}
          />
        )}
      </section>
      {asset.derivativeOf && (
        <VaultSharing
          locale={locale}
          id={asset.id}
          shares={shares}
          image={isImage}
          canCreate={
            asset.status === "approved" &&
            asset.validationState === "validated" &&
            (asset.visibility === "private" ||
              asset.visibility === "restricted")
          }
        />
      )}
      {asset.derivativeOf &&
        asset.mimeType === "application/pdf" &&
        asset.status === "approved" &&
        asset.visibility === "private" && (
          <section className="admin-card">
            <h2>
              {phrase(
                locale,
                "Public PDF attachment",
                "مرفق PDF عام",
                "Herkese açık PDF eki",
              )}
            </h2>
            <AdminForm
              locale={locale}
              action={authorizePdfAttachment.bind(null, locale, asset.id)}
              submit={phrase(
                locale,
                "Authorize public download",
                "تفويض التنزيل العام",
                "Herkese açık indirmeye izin ver",
              )}
              secondary
            >
              <input name="expected" type="hidden" value={asset.updatedAt} />
              <label>
                <input name="confirm" type="checkbox" required />
                {phrase(
                  locale,
                  "Allow downloads when this rendition is attached to a published revision.",
                  "اسمح بالتنزيل عند إرفاق هذه النسخة بإصدار منشور.",
                  "Bu türev yayımlanmış bir sürüme eklendiğinde indirmeye izin ver.",
                )}
              </label>
            </AdminForm>
          </section>
        )}
      <VaultLifecycle
        locale={locale}
        id={asset.id}
        expected={asset.updatedAt}
        archived={asset.status === "archived"}
        pending={deleting}
        dependencies={dependencies.data}
        factors={factors}
      />
    </>
  );
}
