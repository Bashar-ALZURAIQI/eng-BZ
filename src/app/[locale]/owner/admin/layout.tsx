import type { ReactNode } from "react";
import {
  AdminBreadcrumb,
  AdminLocales,
  AdminNavigation,
} from "../../../../components/admin/navigation";
import { OwnerForm } from "../../../../components/owner/forms";
import { ThemeSelect } from "../../../../components/theme-select";
import { SearchDialog } from "../../../../components/search-dialog";
import { adminHref, phrase } from "../../../../lib/admin/labels";
import { messages } from "../../../../lib/messages";
import { signOut } from "../../../../lib/owner/actions";
import { ownerCopy } from "../../../../lib/owner/copy";
import {
  ownerLocale,
  requireOwnerPage,
  type OwnerPageProps,
} from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";
import "./workspace.css";

export default async function AdminLayout({
  params,
  children,
}: Pick<OwnerPageProps, "params"> & { children: ReactNode }) {
  const locale = await ownerLocale(params);
  await requireOwnerPage(locale, "aal2");
  const copy = ownerCopy[locale];
  return (
    <div className="admin-workspace">
      <header className="admin-topbar">
        <a
          className="admin-wordmark"
          href={adminHref(locale)}
          lang="en"
          dir="ltr"
        >
          eng<span>.</span>BZ
        </a>
        <span className="admin-workspace-name">
          {phrase(locale, "Admin workspace", "مساحة الإدارة", "Yönetim alanı")}
        </span>
        <div className="admin-top-controls">
          <details className="admin-account admin-quick-create">
            <summary>{phrase(locale, "Create", "إنشاء", "Oluştur")}</summary>
            <div className="admin-account-panel admin-card">
              <a
                className="ui-link"
                href={`${adminHref(locale, "content")}?kind=project&create=1`}
              >
                {phrase(locale, "Project", "مشروع", "Proje")}
              </a>
              <a
                className="ui-link"
                href={`${adminHref(locale, "content")}?kind=credential&create=1`}
              >
                {phrase(locale, "Credential", "شهادة", "Belge")}
              </a>
              <a
                className="ui-link"
                href={`${adminHref(locale, "content")}?create=1`}
              >
                {phrase(locale, "Other record", "سجل آخر", "Başka kayıt")}
              </a>
            </div>
          </details>
          <AdminLocales locale={locale} />
          <SearchDialog locale={locale} owner />
          <ThemeSelect
            label={messages[locale].themeLabel}
            options={messages[locale].themes}
          />
          <details className="admin-account">
            <summary>{phrase(locale, "Owner", "المالك", "Sahip")}</summary>
            <div className="admin-account-panel admin-card">
              <p>
                {copy.active} <bdi>AAL2</bdi>
              </p>
              <a className="ui-link" href={ownerPath(locale, "security")}>
                {copy.security}
              </a>
              <OwnerForm
                action={signOut.bind(null, locale)}
                copy={copy}
                label={copy.signOut}
                secondary
              />
            </div>
          </details>
        </div>
      </header>
      <AdminNavigation
        locale={locale}
        sections={[
          "",
          "content",
          "appearance",
          "portrait",
          "vault",
          "cv",
          "portfolio",
          "github",
          "contact",
          "card",
          "seo",
          "activity",
          "settings",
        ]}
      />
      <main className="admin-main" id="main">
        <AdminBreadcrumb locale={locale} />
        {children}
      </main>
    </div>
  );
}
