"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { adminHref, modules, phrase, rowLabel } from "../../lib/admin/labels";
import { locales, type Locale } from "../../lib/locales";
import { normalizeSearch } from "../../lib/content/search";

const groups = [
  {
    label: ["Operations", "العمليات", "İşlemler"],
    icon: "▦",
    keys: ["", "activity"],
  },
  {
    label: ["Editorial", "التحرير", "İçerik yönetimi"],
    icon: "▤",
    keys: ["content", "seo"],
  },
  {
    label: ["Integrations", "التكاملات", "Entegrasyonlar"],
    icon: "↔",
    keys: ["github", "contact"],
  },
  {
    label: ["Professional identity", "الهوية المهنية", "Mesleki kimlik"],
    icon: "◇",
    keys: ["portfolio", "cv", "card"],
  },
  {
    label: ["Appearance and media", "المظهر والوسائط", "Görünüm ve medya"],
    icon: "◈",
    keys: ["appearance", "portrait", "vault"],
  },
  {
    label: ["System", "النظام", "Sistem"],
    icon: "⚙",
    keys: ["security", "settings"],
  },
] as const;

export function AdminNavigation({ locale }: { locale: Locale }) {
  const root = adminHref(locale);
  const current = usePathname() || root;
  const active = current.slice(root.length).split("/")[1] || "";
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState(false);
  const term = normalizeSearch(query.trim());
  const name = phrase(
    locale,
    "Workspace navigation",
    "تنقّل مساحة العمل",
    "Çalışma alanı menüsü",
  );

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 48rem)");
    function resize() {
      if (!mobile.matches && drawer.current?.open) drawer.current.close();
    }
    mobile.addEventListener("change", resize);
    return () => mobile.removeEventListener("change", resize);
  }, []);

  function links() {
    const visible = groups.flatMap((group) => {
      const entries = group.keys.flatMap((key) => {
        const row = modules.find(([section]) => section === key);
        return row && normalizeSearch(rowLabel(locale, row)).includes(term)
          ? [row]
          : [];
      });
      return entries.length ? [{ group, entries }] : [];
    });
    return (
      <nav aria-label={name}>
        <label className="admin-module-search">
          {phrase(locale, "Find a module", "ابحث عن وحدة", "Modül bul")}
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {visible.length === 0 && (
          <p role="status">
            {phrase(
              locale,
              "No matching modules",
              "لا توجد وحدات مطابقة",
              "Eşleşen modül yok",
            )}
          </p>
        )}
        {visible.map(({ group, entries }) => (
          <details key={`${group.label[0]}:${Boolean(term)}`} open>
            <summary>
              <span aria-hidden="true">{group.icon}</span>
              {phrase(locale, group.label[0], group.label[1], group.label[2])}
            </summary>
            <ul>
              {entries.map((entry) => (
                <li key={entry[0]}>
                  <a
                    href={adminHref(locale, entry[0])}
                    aria-current={entry[0] === active ? "page" : undefined}
                    onClick={() => drawer.current?.close()}
                  >
                    {rowLabel(locale, entry)}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </nav>
    );
  }

  return (
    <>
      <aside
        className="admin-navigation admin-navigation-desktop"
        aria-label={name}
      >
        {links()}
      </aside>
      <div className="admin-mobile-navigation">
        <button
          ref={trigger}
          className="ui-button ui-button--ghost"
          type="button"
          aria-controls="admin-mobile-drawer"
          aria-expanded={opened}
          onClick={() => {
            drawer.current?.showModal();
            setOpened(true);
          }}
        >
          {name}
        </button>
        <dialog
          ref={drawer}
          id="admin-mobile-drawer"
          aria-label={name}
          className="admin-navigation admin-mobile-drawer"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              drawer.current?.close();
            }
          }}
          onClose={() => {
            setOpened(false);
            trigger.current?.focus();
          }}
        >
          <button
            className="ui-button ui-button--ghost"
            type="button"
            onClick={() => drawer.current?.close()}
          >
            {phrase(locale, "Close", "إغلاق", "Kapat")}
          </button>
          {links()}
        </dialog>
      </div>
    </>
  );
}

export function AdminLocales({ locale }: { locale: Locale }) {
  const path = usePathname() || adminHref(locale);
  return (
    <nav
      className="admin-locales"
      aria-label={phrase(locale, "Language", "اللغة", "Dil")}
    >
      {Object.entries(locales).map(([key, info]) => (
        <a
          key={key}
          href={`/${key}${path.slice(3)}`}
          hrefLang={key}
          lang={key}
          aria-label={info.label}
          aria-current={locale === key ? "true" : undefined}
        >
          {key.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}

export function AdminBreadcrumb({ locale }: { locale: Locale }) {
  const current = usePathname() || adminHref(locale);
  const root = adminHref(locale);
  const section = modules.find(
    ([key]) => key && current.slice(root.length).split("/")[1] === key,
  );
  return (
    <nav
      aria-label={phrase(locale, "Breadcrumbs", "مسار التنقّل", "Gezinim yolu")}
      className="admin-crumb"
    >
      <a href={root}>
        {phrase(locale, "Workspace", "مساحة العمل", "Çalışma alanı")}
      </a>
      {section && (
        <span aria-current="location">{rowLabel(locale, section)}</span>
      )}
    </nav>
  );
}
