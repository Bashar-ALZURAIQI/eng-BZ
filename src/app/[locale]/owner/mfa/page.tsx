import {
  CodeField,
  EnrollmentForm,
  FactorPicker,
  OwnerForm,
} from "../../../../components/owner/forms";
import {
  enrollFactor,
  signOut,
  verifyFactor,
} from "../../../../lib/owner/actions";
import { ownerCopy } from "../../../../lib/owner/copy";
import {
  ownerLocale,
  OwnerSurface,
  requireOwnerPage,
  type OwnerPageProps,
} from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";

export default async function OwnerMfa({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await requireOwnerPage(locale, "aal1");
  const copy = ownerCopy[locale];
  const factors = await client.auth.mfa.listFactors();
  const ids = factors.data?.totp.map(({ id }) => id) ?? [];
  const verify = verifyFactor.bind(null, locale);
  return (
    <OwnerSurface
      locale={locale}
      title={copy.mfa}
      lead={ids.length ? copy.mfaLead : copy.enrollLead}
    >
      <div className="owner-panel">
        {factors.error ? (
          <p role="status">{copy.unavailable}</p>
        ) : ids.length > 0 ? (
          <OwnerForm action={verify} copy={copy} label={copy.verify}>
            <FactorPicker copy={copy} factors={ids} />
            <CodeField copy={copy} />
          </OwnerForm>
        ) : (
          <EnrollmentForm
            enroll={enrollFactor.bind(null, locale)}
            verify={verify}
            copy={copy}
            factors={[]}
          />
        )}
        <a className="ui-link" href={ownerPath(locale, "recovery")}>
          {copy.recovery}
        </a>
        <OwnerForm
          action={signOut.bind(null, locale)}
          copy={copy}
          label={copy.signOut}
          secondary
        />
      </div>
    </OwnerSurface>
  );
}
