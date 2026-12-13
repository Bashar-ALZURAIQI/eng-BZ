import { redirect } from "next/navigation";
import { OwnerForm } from "../../../../components/owner/forms";
import { signIn } from "../../../../lib/owner/actions";
import { readOwnerAccess } from "../../../../lib/owner/authorization";
import { ownerCopy } from "../../../../lib/owner/copy";
import {
  accessMessage,
  ownerLocale,
  OwnerSurface,
  type OwnerPageProps,
} from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";

export default async function OwnerSignIn({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const copy = ownerCopy[locale];
  const { status } = await readOwnerAccess();
  if (status === "aal1" || status === "aal2")
    redirect(ownerPath(locale, status === "aal1" ? "mfa" : "admin"));
  const warning = accessMessage(status);
  return (
    <OwnerSurface locale={locale} title={copy.signIn} lead={copy.signInLead}>
      <div className="owner-panel">
        {warning && (
          <p className="owner-message" role="status">
            {copy[warning]}
          </p>
        )}
        {status !== "unavailable" && (
          <OwnerForm
            action={signIn.bind(null, locale)}
            copy={copy}
            label={copy.proceed}
          >
            <label>
              {copy.email}
              <input
                name="email"
                type="email"
                autoComplete="username"
                maxLength={254}
                dir="ltr"
                required
              />
            </label>
            <label>
              {copy.password}
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                maxLength={256}
                dir="ltr"
                required
              />
            </label>
          </OwnerForm>
        )}
        <a className="ui-link" href={ownerPath(locale, "recovery")}>
          {copy.recovery}
        </a>
      </div>
    </OwnerSurface>
  );
}
