import { VaultUploader } from "../../../../../components/admin/vault-uploader";
import { VaultThumbnail } from "../../../../../components/admin/vault-thumbnail";
import "./vault-workspace.css";
import { VaultOrphans } from "../../../../../components/admin/vault-lifecycle";
import { adminRead } from "../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../lib/admin/labels";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";
import { readVaultList, readVaultUsage } from "../../../../../lib/vault/data";
import {
  formatBytes,
  formatDate,
  vaultBuckets,
  vaultKinds,
  vaultLabel,
  vaultScan,
  vaultSorts,
  vaultStatuses,
  vaultValidation,
} from "../../../../../lib/vault/labels";

export default async function VaultList({
  params,
  searchParams,
}: Omit<OwnerPageProps, "searchParams"> & {
  searchParams: Promise<{
    q?: string;
    kind?: string;
    status?: string;
    validation?: string;
    sort?: string;
    page?: string;
    view?: string;
  }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const query = await searchParams;
  const view = query.view === "grid" ? "grid" : "list";
  const pick = (key: string | undefined, list: readonly string[]) =>
    typeof key === "string" && list.includes(key) ? key : "";
  const q = typeof query.q === "string" ? query.q.slice(0, 120) : "";
  const kind = pick(
    query.kind,
    vaultKinds.map(([key]) => key),
  );
  const status = pick(
    query.status,
    vaultStatuses.map(([key]) => key),
  );
  const validation = pick(
    query.validation,
    vaultValidation.map(([key]) => key),
  );
  const sort = pick(
    query.sort,
    vaultSorts.map(([key]) => key),
  );
  const page =
    typeof query.page === "string" && /^\d{1,3}$/.test(query.page)
      ? Math.min(501, Math.max(1, Number(query.page)))
      : 1;
  const [usage, list, orphans] = await Promise.all([
    readVaultUsage(client),
    readVaultList(client, {
      query: q,
      kind,
      status,
      validation,
      sort: sort || "newest",
      offset: (page - 1) * 20,
    }),
    client.rpc("admin_vault_orphans"),
  ]);
  const factors =
    Array.isArray(orphans.data) && orphans.data.length
      ? ((await client.auth.mfa.listFactors()).data?.totp.filter(
          (factor) => factor.status === "verified",
        ) ?? [])
      : [];
  const root = adminHref(locale, "vault");
  const pageLink = (index: number) =>
    `${root}?${new URLSearchParams({ q, kind, status, validation, sort, view, page: String(index) })}`;
  const any = phrase(locale, "All", "الكل", "Tümü");
  const filtered = Boolean(q || kind || status || validation);
  const pct =
    usage && usage.hardBytes > 0
      ? Math.min(100, Math.round((usage.budgetBytes / usage.hardBytes) * 100))
      : 0;

  return (
    <>
      <header className="admin-heading">
        <div>
          <h1>
            {phrase(locale, "Private Vault", "الخزنة الخاصة", "Özel kasa")}
          </h1>
          <p className="admin-note">
            {phrase(
              locale,
              "Private originals, review status and storage budgets. Nothing here is public.",
              "أصول خاصة وحالة مراجعة وميزانيات تخزين. لا شيء هنا علني.",
              "Özel orijinaller, inceleme durumu ve depolama bütçeleri. Buradaki hiçbir şey herkese açık değildir.",
            )}
          </p>
        </div>
      </header>

      {!usage ? (
        <p className="admin-card" role="status">
          {phrase(
            locale,
            "Storage usage is temporarily unavailable.",
            "استخدام التخزين غير متاح مؤقتًا.",
            "Depolama kullanımı geçici olarak kullanılamıyor.",
          )}
        </p>
      ) : (
        <section
          className="admin-card vault-usage"
          aria-labelledby="vault-usage-title"
        >
          <h2 id="vault-usage-title">
            {phrase(
              locale,
              "Storage usage",
              "استخدام التخزين",
              "Depolama kullanımı",
            )}
          </h2>
          <dl className="admin-metrics">
            <div>
              <dt>
                {phrase(
                  locale,
                  "Recorded assets",
                  "الأصول المسجّلة",
                  "Kayıtlı varlıklar",
                )}
              </dt>
              <dd>{formatBytes(locale, usage.bytes)}</dd>
            </div>
            <div>
              <dt>{phrase(locale, "Files", "الملفات", "Dosyalar")}</dt>
              <dd>
                {usage.budgetFiles} / {usage.hardFiles}
              </dd>
            </div>
            <div>
              <dt>
                {phrase(
                  locale,
                  "Stored across five buckets",
                  "المخزّن في الحاويات الخمس",
                  "Beş kovadaki depolama",
                )}
              </dt>
              <dd>{formatBytes(locale, usage.storageBytes)}</dd>
            </div>
            <div>
              <dt>
                {phrase(
                  locale,
                  "Rendition budget",
                  "ميزانية النسخ المشتقة",
                  "Türev bütçesi",
                )}
              </dt>
              <dd>
                {formatBytes(locale, usage.derivativeBytes)} /{" "}
                {formatBytes(locale, usage.derivativeBudget)}
              </dd>
            </div>
          </dl>
          <progress
            max={usage.hardBytes}
            value={usage.budgetBytes}
            aria-label={phrase(
              locale,
              `Private storage ${pct}% of the hard budget`,
              `التخزين الخاص ${pct}% من الحد الأقصى`,
              `Özel depolama sert bütçenin %${pct} kadarı`,
            )}
          />
          <p className="admin-note">
            {phrase(
              locale,
              `Soft warning at ${formatBytes(locale, usage.softBytes)} and ${usage.softFiles} files. Hard stop at ${formatBytes(locale, usage.hardBytes)} and ${usage.hardFiles} files.`,
              `تنبيه عند ${formatBytes(locale, usage.softBytes)} و${usage.softFiles} ملفًا. توقف نهائي عند ${formatBytes(locale, usage.hardBytes)} و${usage.hardFiles} ملفًا.`,
              `${formatBytes(locale, usage.softBytes)} ve ${usage.softFiles} dosyada uyarı. ${formatBytes(locale, usage.hardBytes)} ve ${usage.hardFiles} dosyada kesin sınır.`,
            )}
          </p>
          {(usage.budgetBytes >= usage.softBytes ||
            usage.budgetFiles >= usage.softFiles) && (
            <p className="admin-feedback" role="status">
              {phrase(
                locale,
                "Storage use has reached the warning threshold.",
                "وصل استخدام التخزين إلى حد التنبيه.",
                "Depolama kullanımı uyarı sınırına ulaştı.",
              )}
            </p>
          )}
          {(usage.pendingFiles > 0 || usage.orphanFiles > 0) && (
            <p className="admin-feedback" role="status">
              {phrase(
                locale,
                `${usage.pendingFiles} incomplete deletion(s) and ${usage.orphanFiles} orphaned object(s) still count toward storage.`,
                `${usage.pendingFiles} عملية حذف غير مكتملة و${usage.orphanFiles} كائنًا يتيمًا ما تزال تُحتسب في التخزين.`,
                `${usage.pendingFiles} tamamlanmamış silme ve ${usage.orphanFiles} sahipsiz nesne depolamaya dahil.`,
              )}
            </p>
          )}
          {usage.buckets.length > 0 && (
            <ul className="admin-inline vault-buckets">
              {usage.buckets.map((bucket) => (
                <li key={bucket.bucket}>
                  {vaultLabel(locale, vaultBuckets, bucket.bucket)}:{" "}
                  {formatBytes(locale, bucket.bytes)} · {bucket.files}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <VaultUploader locale={locale} />
      <VaultOrphans locale={locale} entries={orphans.data} factors={factors} />

      <form method="get" className="admin-card admin-field-grid">
        <input type="hidden" name="view" value={view} />
        <label>
          {phrase(locale, "Search files", "البحث في الملفات", "Dosya ara")}
          <input type="search" name="q" defaultValue={q} maxLength={120} />
        </label>
        <label>
          {phrase(locale, "Category", "الفئة", "Kategori")}
          <select name="kind" defaultValue={kind}>
            <option value="">{any}</option>
            {vaultKinds.map((option) => (
              <option key={option[0]} value={option[0]}>
                {vaultLabel(locale, vaultKinds, option[0])}
              </option>
            ))}
          </select>
        </label>
        <label>
          {phrase(locale, "Review state", "حالة المراجعة", "İnceleme durumu")}
          <select name="validation" defaultValue={validation}>
            <option value="">{any}</option>
            {vaultValidation.map((option) => (
              <option key={option[0]} value={option[0]}>
                {vaultLabel(locale, vaultValidation, option[0])}
              </option>
            ))}
          </select>
        </label>
        <label>
          {phrase(locale, "Publication state", "حالة النشر", "Yayın durumu")}
          <select name="status" defaultValue={status}>
            <option value="">{any}</option>
            {vaultStatuses.map((option) => (
              <option key={option[0]} value={option[0]}>
                {vaultLabel(locale, vaultStatuses, option[0])}
              </option>
            ))}
          </select>
        </label>
        <label>
          {phrase(locale, "Sort by", "الفرز حسب", "Sıralama")}
          <select name="sort" defaultValue={sort}>
            {vaultSorts.map((option) => (
              <option key={option[0]} value={option[0]}>
                {vaultLabel(locale, vaultSorts, option[0])}
              </option>
            ))}
          </select>
        </label>
        <button className="ui-button ui-button--outline">
          {phrase(locale, "Apply", "تطبيق", "Uygula")}
        </button>
      </form>
      <nav
        className="admin-inline"
        aria-label={phrase(
          locale,
          "File view",
          "طريقة عرض الملفات",
          "Dosya görünümü",
        )}
      >
        {(["list", "grid"] as const).map((mode) => (
          <a
            key={mode}
            className="ui-link"
            aria-current={mode === view ? "true" : undefined}
            href={`${root}?${new URLSearchParams({ q, kind, status, validation, sort, view: mode, page: String(page) })}`}
          >
            {mode === "list"
              ? phrase(locale, "List", "قائمة", "Liste")
              : phrase(locale, "Grid", "شبكة", "Izgara")}
          </a>
        ))}
      </nav>

      {!list ? (
        <p role="status">
          {phrase(
            locale,
            "Vault files are temporarily unavailable.",
            "ملفات الخزنة غير متاحة مؤقتًا.",
            "Kasa dosyaları geçici olarak kullanılamıyor.",
          )}
        </p>
      ) : list.records.length === 0 ? (
        <p className="admin-card">
          {filtered || q
            ? phrase(
                locale,
                "No files match these filters.",
                "لا توجد ملفات تطابق هذه المرشحات.",
                "Bu filtrelerle eşleşen dosya yok.",
              )
            : phrase(
                locale,
                "The Vault is empty. Upload a private file to begin.",
                "الخزنة فارغة. ارفع ملفًا خاصًا للبدء.",
                "Kasa boş. Başlamak için özel bir dosya yükleyin.",
              )}
        </p>
      ) : (
        <div className="admin-form">
          {view === "grid" ? (
            <ul className="admin-field-grid admin-record-cards">
              {list.records.map((row) => (
                <li className="admin-card" key={row.id}>
                  {["image/png", "image/jpeg", "image/webp"].includes(
                    row.mimeType,
                  ) && <VaultThumbnail locale={locale} id={row.id} />}
                  <h2>
                    <a className="ui-link" href={`${root}/${row.id}`}>
                      <bdi>{row.filename || row.id.slice(0, 8)}</bdi>
                    </a>
                  </h2>
                  <p>
                    {vaultLabel(locale, vaultKinds, row.kind)} ·{" "}
                    {formatBytes(locale, row.byteSize)}
                  </p>
                  <p className="admin-note">
                    {vaultLabel(locale, vaultValidation, row.validationState)} ·{" "}
                    {vaultLabel(locale, vaultStatuses, row.status)} ·{" "}
                    {vaultLabel(locale, vaultScan, row.scanState)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="admin-card admin-table vault-table"
              tabIndex={0}
              role="region"
              aria-label={phrase(
                locale,
                "Vault files",
                "ملفات الخزنة",
                "Kasa dosyaları",
              )}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">
                      {phrase(locale, "File", "الملف", "Dosya")}
                    </th>
                    <th scope="col">
                      {phrase(locale, "Category", "الفئة", "Kategori")}
                    </th>
                    <th scope="col">
                      {phrase(locale, "Size", "الحجم", "Boyut")}
                    </th>
                    <th scope="col">
                      {phrase(locale, "Review", "المراجعة", "İnceleme")}
                    </th>
                    <th scope="col">
                      {phrase(locale, "Scan", "الفحص", "Tarama")}
                    </th>
                    <th scope="col">
                      {phrase(locale, "Updated", "آخر تحديث", "Güncellendi")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.records.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">
                        <a className="ui-link" href={`${root}/${row.id}`}>
                          <bdi>{row.filename || row.id.slice(0, 8)}</bdi>
                        </a>
                        <small>{row.mimeType}</small>
                      </th>
                      <td>{vaultLabel(locale, vaultKinds, row.kind)}</td>
                      <td>{formatBytes(locale, row.byteSize)}</td>
                      <td>
                        {vaultLabel(
                          locale,
                          vaultValidation,
                          row.validationState,
                        )}
                        <small>
                          {vaultLabel(locale, vaultStatuses, row.status)}
                        </small>
                      </td>
                      <td>{vaultLabel(locale, vaultScan, row.scanState)}</td>
                      <td>
                        <time dateTime={row.updatedAt}>
                          {formatDate(locale, row.updatedAt)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <nav
            className="admin-inline"
            aria-label={phrase(locale, "Pages", "الصفحات", "Sayfalar")}
          >
            {page > 1 && (
              <a className="ui-link" href={pageLink(page - 1)}>
                {phrase(locale, "Previous", "السابق", "Önceki")}
              </a>
            )}
            <span>
              {page} / {Math.max(1, Math.ceil(list.total / 20))}
            </span>
            {page * 20 < list.total && (
              <a className="ui-link" href={pageLink(page + 1)}>
                {phrase(locale, "Next", "التالي", "Sonraki")}
              </a>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
