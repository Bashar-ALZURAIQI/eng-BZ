import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminForm } from "../../../../../../components/admin/form";
import { VaultReview } from "../../../../../../components/admin/vault-review";
import { VaultSharing } from "../../../../../../components/admin/vault-sharing";
import { adminRead } from "../../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";
import {
  generateVaultDerivative,
  renameVaultAsset,
} from "../../../../../../lib/vault/actions";
import { readVaultDetails } from "../../../../../../lib/vault/data";
import { readVaultDerivativeSource } from "../../../../../../lib/vault/derivatives";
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
  const details = await readVaultDetails(client, id.data);
  if (!details) notFound();
  const { asset } = details;
  const isImage = asset.mimeType.startsWith("image/");
  const derivative =
    isImage && asset.isOriginal && asset.status === "approved"
      ? await readVaultDerivativeSource(client, asset.id)
      : null;
  const alt =
    details.translations.find((entry) => entry.locale === locale)?.altText ??
    asset.filename ??
    "";
  const deleting = asset.validationState === "deletion_pending";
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
            {vaultLabel(locale, vaultKinds, asset.kind)} Â·{" "}
            {formatBytes(locale, asset.byteSize)} Â·{" "}
            {vaultLabel(locale, vaultValidation, asset.validationState)}
          </p>
        </div>
        <a className="ui-link" href={adminHref(locale, "vault")}>
          {phrase(
            locale,
            "Back to Vault",
            "Ø§Ù„Ø¹ÙˆØ¯Ø© Ø¥Ù„Ù‰ Ø§Ù„Ø®Ø²Ù†Ø©",
            "Kasaya dÃ¶n",
          )}
        </a>
      </header>

      <section
        className="admin-card vault-detail"
        aria-labelledby="vault-preview-title"
      >
        <h2 id="vault-preview-title">
          {phrase(
            locale,
            "Secure preview",
            "Ù…Ø¹Ø§ÙŠÙ†Ø© Ø¢Ù…Ù†Ø©",
            "GÃ¼venli Ã¶nizleme",
          )}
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
            {phrase(
              locale,
              "PDF files have no inline preview. Download the original only when you intend to review it.",
              "Ù„Ø§ ØªØªÙˆÙØ± Ù…Ø¹Ø§ÙŠÙ†Ø© Ù…Ø¶Ù…Ù‘Ù†Ø© Ù„Ù…Ù„ÙØ§Øª PDF. Ù†Ø²Ù‘Ù„ Ø§Ù„Ø£ØµÙ„ ÙÙ‚Ø· Ø¹Ù†Ø¯Ù…Ø§ ØªÙ†ÙˆÙŠ Ù…Ø±Ø§Ø¬Ø¹ØªÙ‡.",
              "PDF dosyalarÄ±nÄ±n satÄ±r iÃ§i Ã¶nizlemesi yok. Orijinali yalnÄ±zca incelemek istediÄŸinizde indirin.",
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
                  "ØªÙ†Ø²ÙŠÙ„ Ø§Ù„Ø£ØµÙ„",
                  "Orijinali indir",
                )
              : phrase(locale, "Download WebP", "تنزيل WebP", "WebP indir")}
          </a>
          <span className="admin-note">
            {phrase(
              locale,
              "Delivered as an attachment. The object path is never exposed.",
              "ÙŠÙØ³Ù„ÙÙ‘Ù… ÙƒÙ…Ø±ÙÙ‚. Ù„Ø§ ÙŠÙÙƒØ´Ù Ù…Ø³Ø§Ø± Ø§Ù„ÙƒØ§Ø¦Ù† Ø£Ø¨Ø¯Ù‹Ø§.",
              "Ek olarak teslim edilir. Nesne yolu hiÃ§bir zaman gÃ¶sterilmez.",
            )}
          </span>
        </div>
      </section>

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
          {phrase(
            locale,
            "Metadata",
            "Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„ÙˆØµÙÙŠØ©",
            "Ãœst veriler",
          )}
        </h2>
        <dl className="admin-metrics">
          <div>
            <dt>{phrase(locale, "Category", "Ø§Ù„ÙØ¦Ø©", "Kategori")}</dt>
            <dd>{vaultLabel(locale, vaultKinds, asset.kind)}</dd>
          </div>
          <div>
            <dt>{phrase(locale, "MIME type", "Ù†ÙˆØ¹ MIME", "MIME tÃ¼rÃ¼")}</dt>
            <dd dir="ltr">{asset.mimeType}</dd>
          </div>
          <div>
            <dt>
              {phrase(locale, "Dimensions", "Ø§Ù„Ø£Ø¨Ø¹Ø§Ø¯", "Boyutlar")}
            </dt>
            <dd>
              {asset.width && asset.height
                ? `${asset.width} Ã— ${asset.height}`
                : "â€”"}
            </dd>
          </div>
          <div>
            <dt>
              {phrase(
                locale,
                "Publication state",
                "Ø­Ø§Ù„Ø© Ø§Ù„Ù†Ø´Ø±",
                "YayÄ±n durumu",
              )}
            </dt>
            <dd>{vaultLabel(locale, vaultStatuses, asset.status)}</dd>
          </div>
          <div>
            <dt>
              {phrase(
                locale,
                "Review state",
                "Ø­Ø§Ù„Ø© Ø§Ù„Ù…Ø±Ø§Ø¬Ø¹Ø©",
                "Ä°nceleme durumu",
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
                "ÙØ­Øµ Ø§Ù„Ø¨Ø±Ù…Ø¬ÙŠØ§Øª Ø§Ù„Ø®Ø¨ÙŠØ«Ø©",
                "KÃ¶tÃ¼ amaÃ§lÄ± yazÄ±lÄ±m taramasÄ±",
              )}
            </dt>
            <dd>{vaultLabel(locale, vaultScan, asset.scanState)}</dd>
          </div>
          <div>
            <dt>{phrase(locale, "Created", "Ø£ÙÙ†Ø´Ø¦", "OluÅŸturuldu")}</dt>
            <dd>
              <time dateTime={asset.createdAt}>
                {formatDate(locale, asset.createdAt)}
              </time>
            </dd>
          </div>
          <div>
            <dt>{phrase(locale, "Updated", "Ø­ÙØ¯Ù‘Ø«", "GÃ¼ncellendi")}</dt>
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
            "ØªÙØ³Ø¬ÙÙ‘Ù„ Ø¨ØµÙ…Ø© SHA-256 Ø¹Ù†Ø¯ Ø§Ù„Ø±ÙØ¹ Ù„Ù„Ø±Ø¬ÙˆØ¹ ÙÙ‚Ø·. Ù„Ø§ ÙŠÙˆØ¬Ø¯ ÙØ§Ø­Øµ Ù…ØªØµÙ„ØŒ Ù„Ø°Ø§ Ø­Ø§Ù„Ø© Ø§Ù„ÙØ­Øµ ØºÙŠØ± Ù…ØªØ§Ø­Ø©.",
            "SHA-256 yalnÄ±zca baÅŸvuru iÃ§in kaydedilir. TarayÄ±cÄ± baÄŸlÄ± deÄŸil, tarama durumu kullanÄ±lamÄ±yor.",
          )}
        </p>
        <p className="admin-note">
          {phrase(
            locale,
            `Dependencies: ${details.dependencies.content} content link(s), ${details.dependencies.documents} document(s), ${details.dependencies.shares} share link(s), ${details.dependencies.portraitOriginal + details.dependencies.portraitDerivative} portrait binding(s).`,
            `Ø§Ù„ØªØ¨Ø¹ÙŠØ§Øª: ${details.dependencies.content} Ø±Ø¨Ø· Ù…Ø­ØªÙˆÙ‰ØŒ ${details.dependencies.documents} Ù…Ø³ØªÙ†Ø¯ØŒ ${details.dependencies.shares} Ø±Ø§Ø¨Ø· Ù…Ø´Ø§Ø±ÙƒØ©ØŒ ${details.dependencies.portraitOriginal + details.dependencies.portraitDerivative} Ø±Ø¨Ø· ØµÙˆØ±Ø© Ø´Ø®ØµÙŠØ©.`,
            `BaÄŸÄ±mlÄ±lÄ±klar: ${details.dependencies.content} iÃ§erik baÄŸlantÄ±sÄ±, ${details.dependencies.documents} belge, ${details.dependencies.shares} paylaÅŸÄ±m baÄŸlantÄ±sÄ±, ${details.dependencies.portraitOriginal + details.dependencies.portraitDerivative} portre baÄŸÄ±.`,
          )}
        </p>
      </section>

      {asset.isOriginal && (
        <section className="admin-card" aria-labelledby="vault-edit-title">
          <h2 id="vault-edit-title">
            {phrase(
              locale,
              "Edit display metadata",
              "ØªØ¹Ø¯ÙŠÙ„ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…Ø¹Ø±ÙˆØ¶Ø©",
              "GÃ¶rÃ¼nen Ã¼st verileri dÃ¼zenle",
            )}
          </h2>
          <AdminForm
            action={renameVaultAsset.bind(null, locale)}
            locale={locale}
            submit={phrase(
              locale,
              "Save name",
              "Ø­ÙØ¸ Ø§Ù„Ø§Ø³Ù…",
              "AdÄ± kaydet",
            )}
            secondary
          >
            <input type="hidden" name="id" value={asset.id} />
            <input type="hidden" name="expected" value={asset.updatedAt} />
            <label>
              {phrase(
                locale,
                "Display file name",
                "Ø§Ø³Ù… Ø§Ù„Ù…Ù„Ù Ø§Ù„Ù…Ø¹Ø±ÙˆØ¶",
                "GÃ¶rÃ¼nen dosya adÄ±",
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
                "Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„ØªØ³Ù…ÙŠØ© Ù„Ø§ ØªØºÙŠÙ‘Ø± Ù…Ø³Ø§Ø± Ø§Ù„ØªØ®Ø²ÙŠÙ† Ø§Ù„Ø®Ø§Øµ Ø£Ùˆ Ù…Ø­ØªÙˆÙ‰ Ø§Ù„Ù…Ù„Ù.",
                "Yeniden adlandÄ±rma Ã¶zel depolama yolunu veya dosya iÃ§eriÄŸini deÄŸiÅŸtirmez.",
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
            "Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…ØªØ±Ø¬Ù…Ø©",
            "YerelleÅŸtirilmiÅŸ Ã¼st veriler",
          )}
        </h2>
        {details.translations.length === 0 ? (
          <p className="admin-note">
            {phrase(
              locale,
              "No localized alt text or captions yet. Editorial translations are entered manually.",
              "Ù„Ø§ ÙŠÙˆØ¬Ø¯ Ù†Øµ Ø¨Ø¯ÙŠÙ„ Ø£Ùˆ ØªØ¹Ù„ÙŠÙ‚ Ù…ØªØ±Ø¬Ù… Ø¨Ø¹Ø¯. ØªÙØ¯Ø®Ù„ Ø§Ù„ØªØ±Ø¬Ù…Ø§Øª Ø§Ù„ØªØ­Ø±ÙŠØ±ÙŠØ© ÙŠØ¯ÙˆÙŠÙ‹Ø§.",
              "HenÃ¼z yerelleÅŸtirilmiÅŸ alternatif metin veya baÅŸlÄ±k yok. Editoryal Ã§eviriler elle girilir.",
            )}
          </p>
        ) : (
          <div className="admin-table" tabIndex={0} role="region">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    {phrase(locale, "Language", "Ø§Ù„Ù„ØºØ©", "Dil")}
                  </th>
                  <th scope="col">
                    {phrase(
                      locale,
                      "Alt text",
                      "Ø§Ù„Ù†Øµ Ø§Ù„Ø¨Ø¯ÙŠÙ„",
                      "Alternatif metin",
                    )}
                  </th>
                  <th scope="col">
                    {phrase(locale, "Caption", "Ø§Ù„ØªØ¹Ù„ÙŠÙ‚", "BaÅŸlÄ±k")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {details.translations.map((entry) => (
                  <tr key={entry.locale}>
                    <th scope="row">{entry.locale.toUpperCase()}</th>
                    <td>{entry.altText || "â€”"}</td>
                    <td>{entry.caption || "â€”"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card" aria-labelledby="vault-review-title">
        <h2 id="vault-review-title">
          {phrase(
            locale,
            "Owner review",
            "Ù…Ø±Ø§Ø¬Ø¹Ø© Ø§Ù„Ù…Ø§Ù„Ùƒ",
            "Sahip incelemesi",
          )}
        </h2>
        <p className="admin-note">
          {phrase(
            locale,
            "Approval records your review decision. It never publishes the file or changes its private visibility.",
            "ÙŠØ³Ø¬Ù‘Ù„ Ø§Ù„Ø§Ø¹ØªÙ…Ø§Ø¯ Ù‚Ø±Ø§Ø± Ù…Ø±Ø§Ø¬Ø¹ØªÙƒ. Ù„Ø§ ÙŠÙ†Ø´Ø± Ø§Ù„Ù…Ù„Ù ÙˆÙ„Ø§ ÙŠØºÙŠÙ‘Ø± Ø±Ø¤ÙŠØªÙ‡ Ø§Ù„Ø®Ø§ØµØ©.",
            "Onay, inceleme kararÄ±nÄ±zÄ± kaydeder. DosyayÄ± yayÄ±nlamaz veya Ã¶zel gÃ¶rÃ¼nÃ¼rlÃ¼ÄŸÃ¼nÃ¼ deÄŸiÅŸtirmez.",
          )}
        </p>
        {deleting ? (
          <p className="admin-feedback" role="status">
            {phrase(
              locale,
              "This file is pending deletion and cannot be reviewed.",
              "Ù‡Ø°Ø§ Ø§Ù„Ù…Ù„Ù Ø¨Ø§Ù†ØªØ¸Ø§Ø± Ø§Ù„Ø­Ø°Ù ÙˆÙ„Ø§ ÙŠÙ…ÙƒÙ† Ù…Ø±Ø§Ø¬Ø¹ØªÙ‡.",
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
    </>
  );
}
