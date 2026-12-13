import { z } from "zod";
import { randomUUID } from "node:crypto";
import { AdminForm } from "../../../../../components/admin/form";
import { adminRead } from "../../../../../lib/admin/data";
import {
  configureGitHub,
  createGitHubProject,
  decideGitHubImport,
  importGitHubRepository,
} from "../../../../../lib/admin/github-actions";
import { adminHref, phrase } from "../../../../../lib/admin/labels";
import { adminRecordList } from "../../../../../lib/admin/editorial";
import {
  githubOwner,
  parseGitHubRepository,
} from "../../../../../lib/integrations/github";
import { normalizeSearch } from "../../../../../lib/content/search";
import { ownerLocale } from "../../../../../lib/owner/pages";

const queue = z.array(
  z.object({
    name: z.string(),
    status: z.enum([
      "fetching",
      "ready",
      "ineligible",
      "rate_limited",
      "unavailable",
    ]),
    last_attempt: z.string(),
    last_success: z.string().nullable(),
    decision: z.string().nullable(),
    verified_at: z.string().nullable(),
    approved_stage: z.uuid().nullable(),
    project_id: z.uuid().nullable(),
    featured: z.boolean(),
    sync_hours: z.number().int().nullable(),
    history: z.array(
      z.object({
        id: z.uuid(),
        decision: z.string(),
        created_at: z.string(),
        reviewed_at: z.string().nullable(),
      }),
    ),
    stage: z.uuid().nullable(),
    payload: z
      .object({
        description: z.string().nullable(),
        language: z.string().nullable(),
        topics: z.array(z.string()),
        defaultBranch: z.string(),
        archived: z.boolean(),
        readme: z.string().nullable(),
        releases: z
          .array(
            z.object({
              id: z.number(),
              tag: z.string(),
              name: z.string().nullable(),
              publishedAt: z.iso.datetime().nullable(),
            }),
          )
          .max(8)
          .default([]),
      })
      .nullable(),
  }),
);

export default async function GitHubImports({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; view?: string; sort?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const [imports, projectResult] = await Promise.all([
    client.rpc("github_review_queue"),
    client.rpc("admin_records", {
      p_locale: locale,
      p_query: "",
      p_kind: "project",
      p_status: "",
      p_sort: "order",
      p_offset: 0,
    }),
  ]);
  const records = queue.safeParse(imports.data);
  const search = await searchParams;
  const term =
    typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const match = normalizeSearch(term);
  const view =
    z.enum(["all", "pending", "approved", "issues"]).safeParse(search.view)
      .data ?? "all";
  const sort =
    z.enum(["recent", "name"]).safeParse(search.sort).data ?? "recent";
  const root = adminHref(locale, "github");
  const visibleRecords =
    records.data
      ?.filter(
        ({ name, payload, status, decision }) =>
          normalizeSearch(
            [name, payload?.description ?? ""].join(" "),
          ).includes(match) &&
          (view === "all" ||
            (view === "pending" &&
              status === "ready" &&
              decision === "pending") ||
            (view === "approved" && decision === "approved") ||
            (view === "issues" &&
              ["ineligible", "rate_limited", "unavailable"].includes(status))),
      )
      .toSorted((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name, locale)
          : Date.parse(b.last_attempt) - Date.parse(a.last_attempt),
      )
      .map((record) => ({
        ...record,
        repository: parseGitHubRepository(record.name),
      })) ?? [];
  const projects =
    adminRecordList
      .safeParse(projectResult.data)
      .data?.records.filter(({ status }) => status !== "archived") ?? [];
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const views = {
    all: t("All repositories", "كل المستودعات", "Tüm depolar"),
    pending: t("Pending review", "قيد المراجعة", "İnceleme bekliyor"),
    approved: t("Approved", "المعتمدة", "Onaylananlar"),
    issues: t("Fetch issues", "مشكلات الجلب", "Alım sorunları"),
  };
  const decisions: Record<string, string> = {
    approved: t("Approved", "معتمد", "Onaylandı"),
    rejected: t("Rejected", "مرفوض", "Reddedildi"),
    pending: t("Pending review", "قيد المراجعة", "İnceleme bekliyor"),
  };
  const states = {
    fetching: t("Fetching", "جارٍ الجلب", "Alınıyor"),
    ready: t("Fetched", "تم الجلب", "Alındı"),
    ineligible: t(
      "Repository unavailable for import",
      "المستودع غير مؤهل للاستيراد",
      "Depo içe aktarılamıyor",
    ),
    rate_limited: t(
      "Rate limited",
      "تم بلوغ حد الطلبات",
      "İstek sınırına ulaşıldı",
    ),
    unavailable: t(
      "GitHub unavailable",
      "GitHub غير متاح",
      "GitHub kullanılamıyor",
    ),
  };
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <>
      <header className="admin-heading">
        <h1>
          {t(
            "GitHub repository review",
            "مراجعة مستودعات GitHub",
            "GitHub depo incelemesi",
          )}
        </h1>
      </header>
      <section className="admin-card">
        <p>
          <bdi>{githubOwner}</bdi>
        </p>
        <AdminForm
          action={importGitHubRepository.bind(null, locale)}
          locale={locale}
          submit={t("Fetch for review", "جلب للمراجعة", "İnceleme için al")}
        >
          <label>
            {t(
              "Public repository name",
              "اسم المستودع العام",
              "Herkese açık depo adı",
            )}
            <input
              name="repository"
              required
              maxLength={170}
              aria-describedby="admin-github-repository-format"
              dir="ltr"
            />
          </label>
          <p id="admin-github-repository-format" className="admin-note">
            {t(
              "Enter a repository name or its HTTPS link on the approved GitHub account.",
              "أدخل اسم مستودع أو رابط HTTPS له على حساب GitHub المعتمد.",
              "Onaylı GitHub hesabındaki depo adını veya HTTPS bağlantısını girin.",
            )}
          </p>
        </AdminForm>
      </section>
      {records.success && records.data.length > 0 && (
        <section className="admin-card">
          <nav
            className="admin-inline"
            aria-label={t(
              "Review queue views",
              "عروض قائمة المراجعة",
              "İnceleme kuyruğu görünümleri",
            )}
          >
            {Object.entries(views).map(([key, title]) => (
              <a
                key={key}
                className="ui-button ui-button--outline"
                aria-current={view === key ? "page" : undefined}
                href={
                  root + "?" + new URLSearchParams({ view: key, q: term, sort })
                }
              >
                {title}
              </a>
            ))}
          </nav>
          <form className="admin-form" method="get" action={root}>
            <input type="hidden" name="view" value={view} />
            <div className="admin-field-grid">
              <label htmlFor="github-queue-search">
                {t("Find a repository", "ابحث عن مستودع", "Depo bul")}
                <input
                  type="search"
                  id="github-queue-search"
                  name="q"
                  maxLength={120}
                  defaultValue={term}
                />
              </label>
              <label htmlFor="github-queue-sort">
                {t("Sort repositories", "فرز المستودعات", "Depoları sırala")}
                <select id="github-queue-sort" name="sort" defaultValue={sort}>
                  <option value="recent">
                    {t("Latest attempt", "آخر محاولة", "Son deneme")}
                  </option>
                  <option value="name">
                    {t("Repository name", "اسم المستودع", "Depo adı")}
                  </option>
                </select>
              </label>
            </div>
            <button className="ui-button" type="submit">
              {t("Apply filters", "تطبيق عوامل التصفية", "Filtreleri uygula")}
            </button>
          </form>
        </section>
      )}
      {!records.success ? (
        <p role="status">
          {t(
            "Review queue unavailable",
            "قائمة المراجعة غير متاحة",
            "İnceleme kuyruğu kullanılamıyor",
          )}
        </p>
      ) : records.data.length === 0 ? (
        <p>
          {t(
            "No repositories fetched.",
            "لم تُجلب مستودعات بعد.",
            "Henüz depo alınmadı.",
          )}
        </p>
      ) : visibleRecords.length === 0 ? (
        <p role="status">
          {t(
            "No repositories match these filters.",
            "لا توجد مستودعات مطابقة للتصفية.",
            "Filtrelerle eşleşen depo yok.",
          )}
        </p>
      ) : (
        visibleRecords.map(
          ({
            name,
            status,
            last_attempt,
            last_success,
            payload,
            stage,
            decision,
            verified_at,
            approved_stage,
            project_id,
            featured,
            sync_hours,
            history,
            repository,
          }) => (
            <article key={name} className="admin-card">
              <h2>
                <bdi>{name}</bdi>
              </h2>
              <p>
                {states[status]} ·{" "}
                <time dateTime={last_attempt}>
                  {date.format(new Date(last_attempt))}
                </time>
              </p>
              {last_success && (
                <p>
                  {t(
                    "Last successful fetch",
                    "آخر جلب ناجح",
                    "Son başarılı alım",
                  )}{" "}
                  <time dateTime={last_success}>
                    {date.format(new Date(last_success))}
                  </time>
                </p>
              )}
              {payload && (
                <>
                  {repository && (
                    <a
                      className="ui-link"
                      href={`https://github.com/${githubOwner}/${repository}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t("Open on GitHub", "افتح على GitHub", "GitHub'da aç")}
                    </a>
                  )}
                  <p>{payload.description}</p>
                  <p>
                    <bdi>
                      {[
                        payload.language,
                        payload.defaultBranch,
                        ...payload.topics,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </bdi>
                  </p>
                  {payload.archived && (
                    <p>
                      {t(
                        "Archived upstream",
                        "مؤرشف على GitHub",
                        "Kaynakta arşivlenmiş",
                      )}
                    </p>
                  )}
                  {payload.readme && (
                    <details>
                      <summary>README</summary>
                      <pre className="admin-history" dir="auto">
                        {payload.readme}
                      </pre>
                    </details>
                  )}
                  {payload.releases.length > 0 && (
                    <details>
                      <summary>
                        {t(
                          "Public releases",
                          "الإصدارات العامة",
                          "Herkese açık sürümler",
                        )}
                      </summary>
                      <ul>
                        {payload.releases.map((release) => (
                          <li key={release.id}>
                            <bdi>{release.name ?? release.tag}</bdi>
                            {release.publishedAt && (
                              <>
                                {" "}
                                ·{" "}
                                <time dateTime={release.publishedAt}>
                                  {date.format(new Date(release.publishedAt))}
                                </time>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
              {stage &&
                verified_at &&
                status === "ready" &&
                decision === "pending" && (
                  <AdminForm
                    action={decideGitHubImport.bind(null, locale)}
                    locale={locale}
                    submit={t(
                      "Save review decision",
                      "حفظ قرار المراجعة",
                      "İnceleme kararını kaydet",
                    )}
                  >
                    <input type="hidden" name="stage" value={stage} />
                    <label>
                      {t("Decision", "القرار", "Karar")}
                      <select name="decision" required defaultValue="">
                        <option value="" />
                        <option value="approved">
                          {t(
                            "Approve evidence",
                            "اعتماد الدليل",
                            "Kanıtı onayla",
                          )}
                        </option>
                        <option value="rejected">
                          {t("Reject", "رفض", "Reddet")}
                        </option>
                      </select>
                    </label>
                    {!project_id && projects.length > 0 && (
                      <label>
                        {t(
                          "Link approved evidence to a project",
                          "ربط الدليل المعتمد بمشروع",
                          "Onaylı kanıtı projeye bağla",
                        )}
                        <select name="project" defaultValue="">
                          <option value="">
                            {t("No project", "دون مشروع", "Proje yok")}
                          </option>
                          {projects.map(({ id, slug, title }) => (
                            <option key={id} value={id}>
                              {title ?? slug}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </AdminForm>
                )}
              {approved_stage && !project_id && verified_at && (
                <AdminForm
                  action={createGitHubProject.bind(null, locale)}
                  locale={locale}
                  submit={t(
                    "Create project draft",
                    "إنشاء مسودة مشروع",
                    "Proje taslağı oluştur",
                  )}
                >
                  <input type="hidden" name="name" value={name} />
                  <input type="hidden" name="stage" value={approved_stage} />
                  <input type="hidden" name="project" value={randomUUID()} />
                  <label>
                    {t("URL identifier", "معرّف الرابط", "URL tanımlayıcısı")}
                    <input
                      name="slug"
                      required
                      maxLength={100}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    />
                  </label>
                </AdminForm>
              )}
              {last_success && (
                <AdminForm
                  action={configureGitHub.bind(null, locale)}
                  locale={locale}
                  submit={t(
                    "Save synchronization settings",
                    "حفظ إعدادات المزامنة",
                    "Eşitleme ayarlarını kaydet",
                  )}
                >
                  <input type="hidden" name="name" value={name} />
                  <label>
                    {t(
                      "Synchronize every (hours, blank to disable)",
                      "المزامنة كل (بالساعات، اتركه فارغًا للتعطيل)",
                      "Eşitleme aralığı (saat, devre dışı bırakmak için boş bırakın)",
                    )}
                    <input
                      type="number"
                      name="hours"
                      min={1}
                      max={168}
                      defaultValue={sync_hours ?? ""}
                    />
                  </label>
                  {project_id && approved_stage && (
                    <label>
                      <input
                        type="checkbox"
                        name="featured"
                        defaultChecked={featured}
                      />
                      {t(
                        "Feature approved repository",
                        "إبراز المستودع المعتمد",
                        "Onaylı depoyu öne çıkar",
                      )}
                    </label>
                  )}
                </AdminForm>
              )}
              {history.length > 0 && (
                <details>
                  <summary>
                    {t(
                      "Import and review history",
                      "سجل الاستيراد والمراجعة",
                      "İçe aktarma ve inceleme geçmişi",
                    )}
                  </summary>
                  <ul>
                    {history.map((entry) => (
                      <li key={entry.id}>
                        <time dateTime={entry.reviewed_at ?? entry.created_at}>
                          {date.format(
                            new Date(entry.reviewed_at ?? entry.created_at),
                          )}
                        </time>
                        {" · "}
                        {decisions[entry.decision] ?? entry.decision}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          ),
        )
      )}
    </>
  );
}
