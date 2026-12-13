"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { adminHref, modules, phrase, rowLabel } from "../../lib/admin/labels";
import { locales, type Locale } from "../../lib/locales";
import { normalizeSearch } from "../../lib/content/search";
import { AdminIcon } from "./admin-icon";

const modes = ["expanded", "collapsed", "hidden"] as const;
const modeKey = "eng-bz-admin-sidebar";
let mode: (typeof modes)[number] = "expanded";
const eventName = "eng-bz-sidebar-change";
function readMode() {
  try {
    const stored = localStorage.getItem(modeKey);
    return modes.find((entry) => entry === stored) ?? mode;
  } catch {
    return mode;
  }
}
function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener("storage", listener);
  };
}
function cycleSidebar() {
  mode = modes[(modes.indexOf(readMode()) + 1) % modes.length];
  try {
    localStorage.setItem(modeKey, mode);
  } catch {
    // Retain the selection in memory when browser storage is unavailable.
  }
  window.dispatchEvent(new Event(eventName));
}

export function AdminSidebarToggle({ locale }: { locale: Locale }) {
  const selected = useSyncExternalStore(subscribe, readMode, () => "expanded");
  const label = phrase(
    locale,
    "Sidebar mode",
    "وضع الشريط الجانبي",
    "Kenar çubuğu modu",
  );
  const current = {
    expanded: phrase(locale, "Expanded", "موسّع", "Geniş"),
    collapsed: phrase(locale, "Icons only", "أيقونات فقط", "Yalnızca simgeler"),
    hidden: phrase(locale, "Hidden", "مخفي", "Gizli"),
  }[selected as (typeof modes)[number]];
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        !event.ctrlKey ||
        !event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        event.code !== "KeyS"
      )
        return;
      if (
        !window.matchMedia("(min-width: 48.001rem)").matches ||
        (event.target instanceof Element &&
          event.target.closest(
            "input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog[open]",
          ))
      )
        return;
      event.preventDefault();
      cycleSidebar();
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return (
    <button
      type="button"
      className="admin-sidebar-toggle ui-button ui-button--ghost"
      data-sidebar={selected}
      aria-controls="admin-desktop-sidebar"
      aria-keyshortcuts="Control+Shift+S"
      aria-label={label + " · " + current}
      title={label + " · " + current + " (Ctrl+Shift+S)"}
      onClick={cycleSidebar}
    >
      <AdminIcon name="sidebar" />
      <span>{current}</span>
    </button>
  );
}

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
  const sidebarMode = useSyncExternalStore(
    subscribe,
    readMode,
    () => "expanded",
  );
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
                    <AdminIcon name={entry[0]} /> {rowLabel(locale, entry)}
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
        id="admin-desktop-sidebar"
        className="admin-navigation admin-navigation-desktop"
        aria-label={name}
      >
        {sidebarMode === "collapsed" ? (
          <nav aria-label={name} className="admin-icon-rail">
            {groups.map(({ keys, label }) => (
              <ul key={label[0]}>
                {keys.map((key) => {
                  const entry = modules.find(([section]) => section === key)!;
                  const title = rowLabel(locale, entry);
                  return (
                    <li key={key}>
                      <a
                        href={adminHref(locale, key)}
                        title={title}
                        aria-label={title}
                        aria-current={key === active ? "page" : undefined}
                      >
                        <AdminIcon name={key} />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ))}
          </nav>
        ) : (
          links()
        )}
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
