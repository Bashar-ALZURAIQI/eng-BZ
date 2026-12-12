import { z } from "zod";
import { AdminForm } from "../../../../../components/admin/form";
import { adminRead } from "../../../../../lib/admin/data";
import {
  decideGitHubImport,
  importGitHubRepository,
} from "../../../../../lib/admin/github-actions";
import { phrase } from "../../../../../lib/admin/labels";
import { githubOwner } from "../../../../../lib/integrations/github";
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
    stage: z.uuid().nullable(),
    payload: z
      .object({
        description: z.string().nullable(),
        language: z.string().nullable(),
        topics: z.array(z.string()),
        defaultBranch: z.string(),
        archived: z.boolean(),
        readme: z.string().nullable(),
      })
      .nullable(),
  }),
);

export default async function GitHubImports({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const records = queue.safeParse(
    (await client.rpc("github_review_queue")).data,
  );
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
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
              maxLength={100}
              pattern="[A-Za-z0-9_.\-]+"
              dir="ltr"
            />
          </label>
        </AdminForm>
      </section>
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
      ) : (
        records.data.map(
          ({
            name,
            status,
            last_attempt,
            last_success,
            payload,
            stage,
            decision,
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
                </>
              )}
              {stage && status === "ready" && decision === "pending" && (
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
                </AdminForm>
              )}
            </article>
          ),
        )
      )}
    </>
  );
}
