import { OwnerForm } from "../../../components/owner/forms";
import { signOut } from "../../../lib/owner/actions";
import { ownerCopy } from "../../../lib/owner/copy";
import {
  ownerLocale,
  OwnerSurface,
  requireOwnerPage,
  type OwnerPageProps,
} from "../../../lib/owner/pages";
import { ownerPath } from "../../../lib/owner/policy";
import { adminHref, phrase } from "../../../lib/admin/labels";

export default async function OwnerHome({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  await requireOwnerPage(locale, "aal2");
  const copy = ownerCopy[locale];
  return (
    <OwnerSurface locale={locale} title={copy.home} lead={copy.homeLead}>
      <div className="owner-panel">
        <a className="ui-button" href={adminHref(locale)}>
          {phrase(
            locale,
            "Open Command Center",
            "فتح مركز الإدارة",
            "Yönetim merkezini aç",
          )}
        </a>
        <a className="ui-button" href={ownerPath(locale, "security")}>
          {copy.security}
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
