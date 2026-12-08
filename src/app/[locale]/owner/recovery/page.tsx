import { ownerCopy } from "../../../../lib/owner/copy";
import {
  ownerLocale,
  OwnerSurface,
  type OwnerPageProps,
} from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";

export default async function OwnerRecovery({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const copy = ownerCopy[locale];
  return (
    <OwnerSurface
      locale={locale}
      title={copy.recovery}
      lead={copy.recoveryLead}
    >
      <div className="owner-panel">
        <p>{copy.recoverySteps}</p>
        <a className="ui-link" href={ownerPath(locale, "signIn")}>
          {copy.back}
        </a>
      </div>
    </OwnerSurface>
  );
}
