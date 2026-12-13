import { phrase } from "../../../../../lib/admin/labels";
import { SecurityActivity } from "../../../../../components/admin/security-activity";
import {
  CodeField,
  EnrollmentForm,
  FactorPicker,
  OwnerForm,
} from "../../../../../components/owner/forms";
import {
  changeSecurity,
  enrollFactor,
  signOut,
  verifyFactor,
} from "../../../../../lib/owner/actions";
import { ownerCopy } from "../../../../../lib/owner/copy";
import {
  ownerLocale,
  requireOwnerPage,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";
import { ownerPath } from "../../../../../lib/owner/policy";
import "./security-workspace.css";

export default async function OwnerSecurity({
  params,
  searchParams,
}: Pick<OwnerPageProps, "params"> & {
  searchParams: Promise<{
    notice?: string | string[];
    action?: string | string[];
    page?: string | string[];
  }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await requireOwnerPage(locale, "aal2");
  const copy = ownerCopy[locale];
  const [result, query] = await Promise.all([
    client.auth.mfa.listFactors(),
    searchParams,
  ]);
  const { notice } = query;
  const factors =
    result.data?.totp.toSorted(
      (left, right) =>
        left.created_at.localeCompare(right.created_at) ||
        left.id.localeCompare(right.id),
    ) ?? [];
  const ids = factors.map(({ id }) => id);
  const [primary, ...backups] = ids;
  const change = changeSecurity.bind(null, locale);
  const message =
    notice === "verified"
      ? copy.verified
      : notice === "changed"
        ? copy.saved
        : notice === "revoked"
          ? copy.revoked
          : null;

  return (
    <>
      <header className="admin-heading">
        <div>
          <h1>{copy.security}</h1>
          <p>{copy.securityLead}</p>
        </div>
        <a
          className="ui-button ui-button--outline"
          href={ownerPath(locale, "admin")}
        >
          {phrase(
            locale,
            "Go to dashboard",
            "الانتقال إلى لوحة التحكم",
            "Yönetim paneline git",
          )}
        </a>
      </header>
      {message && (
        <p className="owner-message" role="status">
          {message}
        </p>
      )}
      <div className="owner-grid admin-security-grid">
        <div className="admin-security-controls">
          <section className="owner-panel">
            <h2 className="ui-heading ui-heading--3">{copy.factor}</h2>
            <p>
              {result.error ? (
                copy.unavailable
              ) : (
                <>
                  {copy.enabled} <span>{ids.length}</span>
                </>
              )}
            </p>
            {primary && ids.length < 2 && (
              <details>
                <summary>
                  {phrase(
                    locale,
                    "Set up a backup factor",
                    "إعداد عامل احتياطي",
                    "Yedek faktör kur",
                  )}
                </summary>
                <EnrollmentForm
                  enroll={enrollFactor.bind(null, locale)}
                  verify={verifyFactor.bind(null, locale)}
                  copy={copy}
                  factors={ids}
                />
              </details>
            )}
            {primary &&
              backups.map((id) => (
                <details key={id}>
                  <summary>{copy.remove}</summary>
                  <OwnerForm
                    action={change}
                    copy={copy}
                    label={copy.remove}
                    secondary
                  >
                    <input type="hidden" name="operation" value="remove" />
                    <input type="hidden" name="target" value={id} />
                    <input type="hidden" name="factorId" value={primary} />
                    <CodeField copy={copy} />
                  </OwnerForm>
                </details>
              ))}
          </section>
          <section className="owner-panel">
            <h2 className="ui-heading ui-heading--3">{copy.session}</h2>
            <p>{copy.active}</p>
            <OwnerForm
              action={signOut.bind(null, locale)}
              copy={copy}
              label={copy.signOut}
              secondary
            />
            {ids.length > 0 &&
              (["others", "global"] as const).map((scope) => (
                <details key={scope}>
                  <summary>{copy[scope]}</summary>
                  <OwnerForm
                    action={change}
                    copy={copy}
                    label={copy[scope]}
                    secondary
                  >
                    <input type="hidden" name="operation" value={scope} />
                    <FactorPicker copy={copy} factors={ids} />
                    <CodeField copy={copy} />
                  </OwnerForm>
                </details>
              ))}
          </section>
          {ids.length > 0 && (
            <section className="owner-panel">
              <h2 className="ui-heading ui-heading--3">{copy.change}</h2>
              <details>
                <summary>
                  {phrase(
                    locale,
                    "Open password form",
                    "فتح نموذج كلمة المرور",
                    "Parola formunu aç",
                  )}
                </summary>
                <p>{copy.passwordHelp}</p>
                <OwnerForm action={change} copy={copy} label={copy.change}>
                  <input type="hidden" name="operation" value="password" />
                  <label>
                    {copy.currentPassword}
                    <input
                      name="currentPassword"
                      type="password"
                      autoComplete="current-password"
                      dir="ltr"
                      maxLength={256}
                      required
                    />
                  </label>
                  <label>
                    {copy.newPassword}
                    <input
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      dir="ltr"
                      minLength={14}
                      maxLength={256}
                      required
                    />
                  </label>
                  <label>
                    {copy.confirmation}
                    <input
                      name="confirmation"
                      type="password"
                      autoComplete="new-password"
                      dir="ltr"
                      minLength={14}
                      maxLength={256}
                      required
                    />
                  </label>
                  <FactorPicker copy={copy} factors={ids} />
                  <CodeField copy={copy} />
                </OwnerForm>
              </details>
            </section>
          )}
        </div>
        <SecurityActivity
          locale={locale}
          client={client}
          action={query.action}
          page={query.page}
        />
      </div>
    </>
  );
}
