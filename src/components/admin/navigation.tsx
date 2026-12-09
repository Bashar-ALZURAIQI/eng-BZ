"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { adminHref, modules, phrase, rowLabel } from "../../lib/admin/labels";
import { locales, type Locale } from "../../lib/locales";

export function AdminNavigation({
  locale,
  sections,
}: {
  locale: Locale;
  sections: readonly string[];
}) {
  const current = usePathname() || adminHref(locale);
  const root = adminHref(locale);
  const currentSection = current.slice(root.length).split("/")[1] || "";
  const navigation = useRef<HTMLDetailsElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const entries = modules.filter(([key]) => sections.includes(key));
  const filtered = entries.filter((entry) =>
    rowLabel(locale, entry)
      .toLocaleLowerCase(locale)
      .includes(query.trim().toLocaleLowerCase(locale)),
  );
  useEffect(() => {
    if (navigation.current && window.matchMedia("(max-width: 48rem)").matches)
      navigation.current.open = false;
    function onKey(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        navigation.current
      ) {
        event.preventDefault();
        navigation.current.open = true;
        search.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <details
      open
      ref={navigation}
      className="admin-navigation"
      onKeyDown={(event) => {
        if (event.key === "Escape" && navigation.current) {
          navigation.current.open = false;
          navigation.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary>
        {phrase(
          locale,
          "Workspace navigation",
          "تنقّل مساحة العمل",
          "Çalışma alanı menüsü",
        )}
      </summary>
      <nav aria-label={phrase(locale, "Administration", "الإدارة", "Yönetim")}>
        <label className="admin-module-search">
          {phrase(locale, "Find a module", "ابحث عن وحدة", "Modül bul")}
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {filtered.length === 0 ? (
          <p role="status">
            {phrase(
              locale,
              "No matching modules",
              "لا توجد وحدات مطابقة",
              "Eşleşen modül yok",
            )}
          </p>
        ) : (
          <ul>
            {filtered.map((entry) => (
              <li key={entry[0]}>
                <a
                  href={adminHref(locale, entry[0])}
                  aria-current={
                    entry[0] === currentSection ? "page" : undefined
                  }
                >
                  {rowLabel(locale, entry)}
                </a>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </details>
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
