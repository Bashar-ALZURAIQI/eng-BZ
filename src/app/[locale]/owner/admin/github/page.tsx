import { Suspense } from "react";
import { AdminIcon } from "../../../../../components/admin/admin-icon";
import { ContentCreateDialog } from "../../../../../components/admin/content-create-dialog";
import { EditorialOperation } from "../../../../../components/admin/editorial-controls";
import {
  GitHubInterval,
  GitHubProjectPicker,
} from "../../../../../components/admin/github-hub-controls";
import "../content/studio.css";
import "./github-hub.css";
import { GitHubReadme } from "../../../../../components/admin/github-readme";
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
    retry_at: z.string().nullable().optional(),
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

type HubProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    view?: string;
    sort?: string;
    layout?: string;
    repository?: string;
    tab?: string;
    import?: string;
  }>;
};

export default async function GitHubHub(props: HubProps) {
  const locale = await ownerLocale(props.params);
  return (
    <Suspense
      fallback={
        <p className="studio-state" role="status">
          {phrase(
            locale,
            "Loading repository review queue…",
            "جارٍ تحميل قائمة المستودعات…",
            "Depo inceleme kuyruğu yükleniyor…",
          )}
        </p>
      }
    >
      <GitHubImports {...props} />
    </Suspense>
  );
}

async function GitHubImports({ params, searchParams }: HubProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const search = await searchParams;
  const [imports, projectResult] = await Promise.all([
    client.rpc("github_review_queue"),
    search.repository
      ? client.rpc("admin_records", {
          p_locale: locale,
          p_query: "",
          p_kind: "project",
          p_status: "",
          p_sort: "order",
          p_offset: 0,
        })
      : null,
  ]);
  const records = queue.safeParse(imports.data);
  const term =
    typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const match = normalizeSearch(term);
  const view =
    z.enum(["all", "pending", "approved", "issues"]).safeParse(search.view)
      .data ?? "all";
  const sort =
    z.enum(["recent", "name"]).safeParse(search.sort).data ?? "recent";
  const root = adminHref(locale, "github");
  const all = records.data ?? [];
  const isIssue = (status: string) =>
    ["ineligible", "rate_limited", "unavailable"].includes(status);
  const pending = ({
    status,
    decision,
  }: Pick<(typeof all)[number], "status" | "decision">) =>
    status === "ready" && decision === "pending";
  const approved = ({ approved_stage, decision }: (typeof all)[number]) =>
    approved_stage !== null || decision === "approved";
  const visibleRecords = all
    .filter(
      (row) =>
        normalizeSearch(
          [row.name, row.payload?.description ?? ""].join(" "),
        ).includes(match) &&
        (view === "all" ||
          (view === "pending" && pending(row)) ||
          (view === "approved" && approved(row)) ||
          (view === "issues" && isIssue(row.status))),
    )
    .toSorted((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, locale)
        : Date.parse(b.last_attempt) - Date.parse(a.last_attempt),
    );
  const projects =
    adminRecordList
      .safeParse(projectResult?.data)
      .data?.records.filter(
        ({ id, status }) =>
          status !== "archived" &&
          !all.some(({ project_id }) => project_id === id),
      ) ?? [];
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
  const format = new Intl.NumberFormat(locale);
  const layout = search.layout === "table" ? "table" : "cards";
  const link = (values: Record<string, string> = {}) =>
    root +
    "?" +
    new URLSearchParams({ q: term, view, sort, layout, ...values });
  const repositoryRow = all.find(({ name }) => name === search.repository);
  const tabs = [
    ["overview", t("Overview", "نظرة عامة", "Genel bakış"), "overview"],
    [
      "readme",
      t("README & releases", "README والإصدارات", "README ve sürümler"),
      "content",
    ],
    [
      "review",
      t(
        "Review & project linking",
        "المراجعة وربط المشروع",
        "İnceleme ve proje bağlantısı",
      ),
      "ready",
    ],
    ["sync", t("Synchronization", "المزامنة", "Eşitleme"), "settings"],
    [
      "history",
      t(
        "Import & review history",
        "سجل الاستيراد والمراجعة",
        "İçe aktarma ve inceleme geçmişi",
      ),
      "activity",
    ],
  ] as const;
  const tab = tabs.find(([key]) => key === search.tab)?.[0] ?? "overview";
  const time = (value: string | null | undefined) =>
    value && Number.isFinite(Date.parse(value)) ? (
      <time dateTime={value}>{date.format(new Date(value))}</time>
    ) : (
      "—"
    );
  const noReview = t("No review", "لا توجد مراجعة", "İnceleme yok");
  const reviewLabel = (decision: string | null) =>
    decision && Object.hasOwn(decisions, decision)
      ? decisions[decision]
      : noReview;
  const badges = ({
    status,
    decision,
  }: Pick<(typeof all)[number], "status" | "decision">) => ({
    fetch: (
      <span
        className="studio-badge"
        data-tone={status === "ready" ? "info" : "gold"}
      >
        <AdminIcon name={status === "ready" ? "github" : "pendingReview"} />{" "}
        {states[status]}
      </span>
    ),
    review: (
      <span
        className="studio-badge"
        data-tone={
          decision === "approved"
            ? "success"
            : decision === "rejected" || decision === "pending"
              ? "gold"
              : "muted"
        }
      >
        <AdminIcon name={decision === "approved" ? "ready" : "drafts"} />{" "}
        {reviewLabel(decision)}
      </span>
    ),
  });
  const repoLink = (row: (typeof all)[number]) => {
    const repository = parseGitHubRepository(row.name);
    return row.payload && repository ? (
      <a
        className="ui-link"
        href={`https://github.com/${githubOwner}/${repository}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("Open on GitHub", "افتح على GitHub", "GitHub'da aç")}
      </a>
    ) : null;
  };
  const manage = t("Manage repository", "إدارة المستودع", "Depoyu yönet");
  const manageLink = (name: string) => link({ repository: name });
  const fetchFacts = (row: (typeof all)[number]) => (
    <dl className="hub-facts">
      <div>
        <dt>{t("Latest attempt", "آخر محاولة", "Son deneme")}</dt>
        <dd>{time(row.last_attempt)}</dd>
      </div>
      <div>
        <dt>
          {t("Last successful fetch", "آخر جلب ناجح", "Son başarılı alım")}
        </dt>
        <dd>{time(row.last_success)}</dd>
      </div>
      <div>
        <dt>
          {t(
            "Evidence verified",
            "تاريخ التحقق من الدليل",
            "Kanıt doğrulaması",
          )}
        </dt>
        <dd>{time(row.verified_at)}</dd>
      </div>
      {row.status === "rate_limited" && row.retry_at && (
        <div>
          <dt>
            {t("Retry after", "أعد المحاولة بعد", "Sonra yeniden deneyin")}
          </dt>
          <dd>{time(row.retry_at)}</dd>
        </div>
      )}
    </dl>
  );
  const metadata = (row: (typeof all)[number]) =>
    row.payload && (
      <>
        {row.payload.description && (
          <p className="hub-description" dir="auto">
            {row.payload.description}
          </p>
        )}
        <dl className="hub-facts">
          <div>
            <dt>{t("Primary language", "اللغة الرئيسية", "Birincil dil")}</dt>
            <dd>
              <bdi dir="ltr">{row.payload.language ?? "—"}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t("Default branch", "الفرع الافتراضي", "Varsayılan dal")}</dt>
            <dd>
              <bdi dir="ltr">{row.payload.defaultBranch}</bdi>
            </dd>
          </div>
          <div>
            <dt>
              {t("Fetched releases", "الإصدارات المُجلَبة", "Alınan sürümler")}
            </dt>
            <dd>{format.format(row.payload.releases.length)}</dd>
          </div>
        </dl>
        {row.payload.topics.length > 0 && (
          <ul
            className="hub-topics"
            aria-label={t("Topics", "الموضوعات", "Konular")}
          >
            {row.payload.topics.map((topic, index) => (
              <li key={index}>
                <bdi dir="ltr">{topic}</bdi>
              </li>
            ))}
          </ul>
        )}
        {row.payload.archived && (
          <span className="studio-badge" data-tone="gold">
            <AdminIcon name="vault" />{" "}
            {t("Archived upstream", "مؤرشف على GitHub", "Kaynakta arşivlenmiş")}
          </span>
        )}
      </>
    );
  const importLabel = t(
    "Import repository",
    "استيراد مستودع",
    "Depoyu içe aktar",
  );
  const historyLabel = t(
    "Import and review history",
    "سجل الاستيراد والمراجعة",
    "İçe aktarma ve inceleme geçmişi",
  );

  if (repositoryRow) {
    const row = repositoryRow;
    const {
      stage,
      verified_at,
      status,
      decision,
      project_id,
      approved_stage,
      name,
    } = row;
    const { fetch, review } = badges(row);
    const fresh =
      verified_at && Date.parse(verified_at) > Date.now() - 86_400_000;
    const canReview =
      stage && fresh && status === "ready" && decision === "pending";
    return (
      <div className="editorial-studio github-hub">
        <header className="b3-hero hub-hero">
          <div>
            <a className="ui-link" href={link()}>
              {t("GitHub Hub", "مركز GitHub", "GitHub Merkezi")}
            </a>
            <h1>
              <bdi dir="ltr">{name}</bdi>
            </h1>
            <div className="studio-actions">
              {fetch}
              {review}
            </div>
          </div>
          {repoLink(row)}
        </header>
        <nav
          className="studio-categories hub-tabs"
          aria-label={t(
            "Repository workspace",
            "مساحة المستودع",
            "Depo çalışma alanı",
          )}
        >
          {tabs.map(([key, label, icon]) => (
            <a
              key={key}
              aria-current={tab === key ? "page" : undefined}
              href={link({ repository: name, tab: key })}
            >
              <AdminIcon name={icon} />
              {label}
            </a>
          ))}
        </nav>
        {tab === "overview" && (
          <section className="studio-panel hub-section">
            <h2>{tabs[0][1]}</h2>
            {metadata(row)}
            {fetchFacts(row)}
            {row.approved_stage && row.decision !== "approved" && (
              <p>
                {t(
                  "Previously approved evidence is on file.",
                  "يوجد دليل سبق اعتماده.",
                  "Daha önce onaylanan kanıt kayıtlı.",
                )}
              </p>
            )}
          </section>
        )}
        {tab === "readme" && (
          <section className="studio-panel hub-section">
            <h2>
              <bdi dir="ltr">README</bdi>
            </h2>
            {row.payload?.readme ? (
              <GitHubReadme text={row.payload.readme} />
            ) : (
              <p>
                {t(
                  "No README was fetched.",
                  "لم يُجلب ملف README.",
                  "README alınmadı.",
                )}
              </p>
            )}
            <h2>
              {t(
                "Public releases",
                "الإصدارات العامة",
                "Herkese açık sürümler",
              )}
            </h2>
            {row.payload?.releases.length ? (
              <ul className="hub-history">
                {row.payload.releases.map((release) => (
                  <li key={release.id}>
                    <bdi dir="ltr">{release.name ?? release.tag}</bdi>
                    <bdi dir="ltr">{release.tag}</bdi>
                    {time(release.publishedAt)}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {t(
                  "No releases were fetched.",
                  "لم تُجلب إصدارات.",
                  "Sürüm alınmadı.",
                )}
              </p>
            )}
          </section>
        )}
        {tab === "review" && (
          <section className="studio-panel hub-section">
            <h2>{tabs[2][1]}</h2>
            {project_id && (
              <a
                className="ui-link"
                href={adminHref(locale, "content/" + project_id)}
              >
                {t(
                  "Open linked project",
                  "فتح المشروع المرتبط",
                  "Bağlı projeyi aç",
                )}
              </a>
            )}
            {verified_at && !fresh && (
              <p role="status">
                {t(
                  "Verification expired. Fetch the repository again before reviewing or creating a project.",
                  "انتهت صلاحية التحقق. أعد جلب المستودع قبل المراجعة أو إنشاء مشروع.",
                  "Doğrulamanın süresi doldu. İncelemeden veya proje oluşturmadan önce depoyu tekrar alın.",
                )}
              </p>
            )}
            {canReview ? (
              <div className="studio-actions">
                <EditorialOperation
                  action={decideGitHubImport.bind(null, locale)}
                  locale={locale}
                  label={t(
                    "Approve evidence",
                    "اعتماد الدليل",
                    "Kanıtı onayla",
                  )}
                  confirmation={t(
                    "Approve this fetched evidence. You can optionally link it to an eligible project.",
                    "اعتمد هذا الدليل المجلوب. يمكنك ربطه بمشروع مؤهل.",
                    "Alınan kanıtı onaylayın. İsterseniz uygun bir projeye bağlayın.",
                  )}
                >
                  <input type="hidden" name="stage" value={stage} />
                  <input type="hidden" name="decision" value="approved" />
                  {!project_id && projects.length > 0 && (
                    <GitHubProjectPicker
                      locale={locale}
                      projects={projects.map(({ id, title, slug }) => ({
                        id,
                        name: title ?? slug,
                      }))}
                    />
                  )}
                </EditorialOperation>
                <EditorialOperation
                  action={decideGitHubImport.bind(null, locale)}
                  locale={locale}
                  label={t("Reject evidence", "رفض الدليل", "Kanıtı reddet")}
                  confirmation={t(
                    "Record a rejection for this fetched evidence.",
                    "سجّل رفض الدليل المجلوب.",
                    "Alınan kanıt için ret kararı kaydedin.",
                  )}
                >
                  <input type="hidden" name="stage" value={stage} />
                  <input type="hidden" name="decision" value="rejected" />
                </EditorialOperation>
              </div>
            ) : (
              <p>
                {t(
                  "There is no verified fetch awaiting a decision.",
                  "لا توجد عملية جلب متحقق منها بانتظار قرار.",
                  "Karar bekleyen doğrulanmış alım yok.",
                )}
              </p>
            )}
            {approved_stage && !project_id && fresh && status === "ready" && (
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
                    dir="ltr"
                  />
                </label>
              </AdminForm>
            )}
          </section>
        )}
        {tab === "sync" && (
          <section className="studio-panel hub-section">
            <h2>{tabs[3][1]}</h2>
            {fetchFacts(row)}
            {row.last_success && (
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
                <GitHubInterval
                  locale={locale}
                  key={row.sync_hours ?? "disabled"}
                  hours={row.sync_hours}
                />
                {project_id && approved_stage && (
                  <label className="hub-check">
                    <input
                      type="checkbox"
                      name="featured"
                      defaultChecked={row.featured}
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
            <AdminForm
              action={importGitHubRepository.bind(null, locale)}
              locale={locale}
              submit={t(
                "Fetch again for review",
                "إعادة الجلب للمراجعة",
                "İnceleme için yeniden al",
              )}
              secondary
            >
              <input type="hidden" name="repository" value={name} />
            </AdminForm>
            <p className="admin-note">
              {t(
                "The timestamps reflect recorded fetches. Live scheduler status is unavailable here.",
                "تعكس التواريخ عمليات الجلب المسجلة. حالة المجدول المباشرة غير متاحة هنا.",
                "Zaman damgaları kayıtlı alımları gösterir. Zamanlayıcının canlı durumu burada kullanılamıyor.",
              )}
            </p>
          </section>
        )}
        {tab === "history" && (
          <section className="studio-panel hub-section">
            <h2>{historyLabel}</h2>
            {row.history.length ? (
              <ul className="hub-history">
                {row.history.map((entry) => (
                  <li key={entry.id}>
                    <strong>{reviewLabel(entry.decision)}</strong>
                    <span>
                      {t("Imported", "الاستيراد", "İçe aktarıldı")} ·{" "}
                      {time(entry.created_at)}
                    </span>
                    {entry.reviewed_at && (
                      <span>
                        {t("Reviewed", "المراجعة", "İncelendi")} ·{" "}
                        {time(entry.reviewed_at)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {t(
                  "No review history is available.",
                  "لا يوجد سجل مراجعة متاح.",
                  "İnceleme geçmişi yok.",
                )}
              </p>
            )}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="editorial-studio github-hub">
      <header className="b3-hero hub-hero">
        <div>
          <h1>{t("GitHub Hub", "مركز GitHub", "GitHub Merkezi")}</h1>
          <p>
            {t(
              "Review public repository evidence and link it to projects.",
              "راجع أدلة المستودعات العامة واربطها بالمشاريع.",
              "Herkese açık depo kanıtlarını inceleyin ve projelere bağlayın.",
            )}
          </p>
        </div>
        <ContentCreateDialog
          title={importLabel}
          description={t(
            "Enter a repository name or its HTTPS link on the approved GitHub account.",
            "أدخل اسم مستودع أو رابط HTTPS له على حساب GitHub المعتمد.",
            "Onaylı GitHub hesabındaki depo adını veya HTTPS bağlantısını girin.",
          )}
          close={t("Close", "إغلاق", "Kapat")}
          initialOpen={search.import === "1"}
        >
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
              <input name="repository" required maxLength={170} dir="ltr" />
            </label>
          </AdminForm>
        </ContentCreateDialog>
      </header>
      <section
        className="studio-panel hub-account"
        aria-label={t("Approved account", "الحساب المعتمد", "Onaylı hesap")}
      >
        <span className="b3-icon" aria-hidden="true">
          <AdminIcon name="github" />
        </span>
        <div>
          <strong>
            {t("Approved account", "الحساب المعتمد", "Onaylı hesap")}
          </strong>
          <br />
          <a
            className="ui-link"
            href={`https://github.com/${githubOwner}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <bdi dir="ltr">{githubOwner}</bdi>
          </a>
        </div>
        <p>
          {t(
            "Public repositories only",
            "المستودعات العامة فقط",
            "Yalnızca herkese açık depolar",
          )}
        </p>
      </section>
      {records.success && (
        <>
          <dl className="studio-metrics hub-metrics">
            {(
              [
                [
                  "github",
                  t(
                    "Repositories in queue",
                    "المستودعات في القائمة",
                    "Kuyruktaki depolar",
                  ),
                  all.length,
                ],
                ["pendingReview", views.pending, all.filter(pending).length],
                ["ready", views.approved, all.filter(approved).length],
                [
                  "activity",
                  views.issues,
                  all.filter(({ status }) => isIssue(status)).length,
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
          {all.length === 100 && (
            <p className="admin-note">
              {t(
                "Counts cover the 100 latest repositories in the review queue.",
                "تغطي الأعداد أحدث 100 مستودع في قائمة المراجعة.",
                "Sayılar inceleme kuyruğundaki en son 100 depoyu kapsar.",
              )}
            </p>
          )}
        </>
      )}
      {all.length > 0 && (
        <section className="studio-panel hub-section">
          <nav
            className="studio-categories"
            aria-label={t(
              "Review queue views",
              "عروض قائمة المراجعة",
              "İnceleme kuyruğu görünümleri",
            )}
          >
            {Object.entries(views).map(([key, label]) => (
              <a
                key={key}
                href={link({ view: key })}
                aria-current={key === view ? "page" : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
          <form
            className="studio-filters hub-filters"
            method="get"
            action={root}
          >
            <input type="hidden" name="view" value={view} />
            <input type="hidden" name="layout" value={layout} />
            <label>
              {t("Find a repository", "ابحث عن مستودع", "Depo bul")}
              <input
                type="search"
                name="q"
                maxLength={120}
                defaultValue={term}
              />
            </label>
            <label>
              {t("Sort repositories", "فرز المستودعات", "Depoları sırala")}
              <select name="sort" defaultValue={sort}>
                <option value="recent">
                  {t("Latest attempt", "آخر محاولة", "Son deneme")}
                </option>
                <option value="name">
                  {t("Repository name", "اسم المستودع", "Depo adı")}
                </option>
              </select>
            </label>
            <div className="studio-actions">
              <button type="submit" className="ui-button">
                {t("Apply filters", "تطبيق عوامل التصفية", "Filtreleri uygula")}
              </button>
              {(term || view !== "all" || sort !== "recent") && (
                <a
                  className="ui-link"
                  href={link({ q: "", view: "all", sort: "recent" })}
                >
                  {t("Reset", "إعادة ضبط", "Sıfırla")}
                </a>
              )}
            </div>
          </form>
          <nav
            className="studio-switch"
            aria-label={t(
              "Repository layout",
              "عرض المستودعات",
              "Depo görünümü",
            )}
          >
            <a
              href={link({ layout: "cards" })}
              aria-current={layout === "cards" ? "page" : undefined}
            >
              <AdminIcon name="overview" />
              {t("Cards", "بطاقات", "Kartlar")}
            </a>
            <a
              href={link({ layout: "table" })}
              aria-current={layout === "table" ? "page" : undefined}
            >
              <AdminIcon name="content" />
              {t("Table", "جدول", "Tablo")}
            </a>
          </nav>
        </section>
      )}
      {!records.success ? (
        <p className="studio-state" role="status">
          {t(
            "Review queue unavailable",
            "قائمة المراجعة غير متاحة",
            "İnceleme kuyruğu kullanılamıyor",
          )}
          <a className="ui-link" href={link()}>
            {t("Try again", "حاول مجددًا", "Tekrar deneyin")}
          </a>
        </p>
      ) : !visibleRecords.length ? (
        <section className="studio-state">
          <AdminIcon name="github" />
          <h2>
            {all.length
              ? t(
                  "No repositories match these filters.",
                  "لا توجد مستودعات مطابقة للتصفية.",
                  "Filtrelerle eşleşen depo yok.",
                )
              : t(
                  "No repositories fetched.",
                  "لم تُجلب مستودعات بعد.",
                  "Henüz depo alınmadı.",
                )}
          </h2>
          <a
            className="ui-link"
            href={
              all.length
                ? link({ q: "", view: "all", sort: "recent" })
                : link({ import: "1" })
            }
          >
            {all.length
              ? t(
                  "Reset filters",
                  "إعادة ضبط عوامل التصفية",
                  "Filtreleri sıfırla",
                )
              : importLabel}
          </a>
        </section>
      ) : layout === "cards" ? (
        <ul className="studio-grid hub-grid">
          {visibleRecords.map((row) => {
            const { fetch, review } = badges(row);
            return (
              <li key={row.name} className="studio-panel studio-card hub-card">
                <h2>
                  <a className="ui-link" href={manageLink(row.name)}>
                    <bdi dir="ltr">{row.name}</bdi>
                  </a>
                </h2>
                <div className="studio-actions">
                  {fetch}
                  {review}
                </div>
                {metadata(row)}
                <p className="admin-note">
                  {t("Latest attempt", "آخر محاولة", "Son deneme")} ·{" "}
                  {time(row.last_attempt)}
                </p>
                <div className="studio-actions hub-card-actions">
                  <a
                    className="ui-link"
                    href={manageLink(row.name)}
                    aria-label={manage + " · " + row.name}
                  >
                    {manage}
                  </a>
                  {repoLink(row)}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div
          className="studio-panel studio-table admin-table"
          role="region"
          tabIndex={0}
          aria-label={t("Repository table", "جدول المستودعات", "Depo tablosu")}
        >
          <table>
            <thead>
              <tr>
                {[
                  t("Repository", "المستودع", "Depo"),
                  t("Fetch status", "حالة الجلب", "Alım durumu"),
                  t("Review status", "حالة المراجعة", "İnceleme durumu"),
                  t("Latest attempt", "آخر محاولة", "Son deneme"),
                  t("Actions", "الإجراءات", "İşlemler"),
                ].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRecords.map((row) => {
                const { fetch, review } = badges(row);
                return (
                  <tr key={row.name}>
                    <th scope="row">
                      <a className="ui-link" href={manageLink(row.name)}>
                        <bdi dir="ltr">{row.name}</bdi>
                      </a>
                      {row.payload?.language && (
                        <small>
                          <bdi dir="ltr">{row.payload.language}</bdi>
                        </small>
                      )}
                    </th>
                    <td>{fetch}</td>
                    <td>{review}</td>
                    <td>{time(row.last_attempt)}</td>
                    <td>
                      {repoLink(row) ?? (
                        <a className="ui-link" href={manageLink(row.name)}>
                          {manage}
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
