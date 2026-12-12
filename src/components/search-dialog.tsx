"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "../lib/locales";
import { phrase } from "../lib/admin/labels";
import { searchResponse, type SearchResult } from "../lib/content/search";

export function SearchDialog({
  locale,
  owner = false,
}: {
  locale: Locale;
  owner?: boolean;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{
    results: SearchResult[];
    more: boolean;
  } | null>(null);
  const [problem, setProblem] = useState(false);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const label = owner
    ? t(
        "Search editorial records",
        "البحث في السجلات",
        "İçerik kayıtlarında ara",
      )
    : t("Search site", "البحث في الموقع", "Sitede ara");
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        trigger.current?.click();
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, []);
  useEffect(() => {
    if (!open || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const url = `${owner ? "/api/owner/search" : "/api/search"}?${new URLSearchParams({ locale, q: query, offset: String(offset) })}`;
        const response = await fetch(url, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Unavailable");
        const payload = searchResponse.parse(await response.json());
        if (!controller.signal.aborted) setResult(payload);
      } catch {
        if (!controller.signal.aborted) setProblem(true);
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [locale, offset, open, owner, query]);
  function show() {
    if (!dialog.current || dialog.current.open) return;
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : trigger.current;
    dialog.current.showModal();
    setOpen(true);
    input.current?.focus();
  }
  function close() {
    setOpen(false);
    setQuery("");
    setOffset(0);
    setResult(null);
    setProblem(false);
    requestAnimationFrame(() =>
      (previousFocus.current ?? trigger.current)?.focus(),
    );
  }
  function changeOffset(next: number) {
    setOffset(next);
    setResult(null);
    setProblem(false);
    input.current?.focus();
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="ui-button ui-button--ghost"
        aria-label={label}
        onClick={show}
      >
        <span aria-hidden="true">⌕</span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="site-search-dialog"
        onClose={close}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            dialog.current?.close();
            return;
          }
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          const links = Array.from(
            event.currentTarget.querySelectorAll<HTMLAnchorElement>("ol a"),
          );
          if (
            !links.length ||
            (event.target !== input.current &&
              !links.includes(event.target as HTMLAnchorElement))
          )
            return;
          event.preventDefault();
          const current = links.indexOf(event.target as HTMLAnchorElement);
          if (event.key === "ArrowUp" && current <= 0)
            return input.current?.focus();
          links[
            Math.min(
              links.length - 1,
              current + (event.key === "ArrowDown" ? 1 : -1),
            )
          ]?.focus();
        }}
      >
        <header>
          <h2 id={titleId}>{label}</h2>
          <button
            type="button"
            className="ui-button ui-button--ghost"
            onClick={() => dialog.current?.close()}
          >
            {t("Close", "إغلاق", "Kapat")}
          </button>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            dialog.current?.querySelector<HTMLAnchorElement>("ol a")?.click();
          }}
        >
          <input
            ref={input}
            type="search"
            aria-label={label}
            maxLength={120}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOffset(0);
              setResult(null);
              setProblem(false);
            }}
          />
        </form>
        {problem ? (
          <p role="status">
            {t(
              "Search is temporarily unavailable.",
              "البحث غير متاح مؤقتًا.",
              "Arama geçici olarak kullanılamıyor.",
            )}
          </p>
        ) : query.trim().length < 2 ? (
          <p>
            {t(
              "Enter at least two characters.",
              "أدخل حرفين على الأقل.",
              "En az iki karakter girin.",
            )}
          </p>
        ) : !result ? (
          <p role="status">{t("Searching…", "جارٍ البحث…", "Aranıyor…")}</p>
        ) : result.results.length === 0 ? (
          <p role="status">
            {t(
              "No matching results.",
              "لا توجد نتائج مطابقة.",
              "Eşleşen sonuç yok.",
            )}
          </p>
        ) : (
          <>
            <p className="sr-only" role="status">
              {t(
                `Results on this page: ${result.results.length}`,
                `نتائج هذه الصفحة: ${result.results.length}`,
                `Bu sayfadaki sonuçlar: ${result.results.length}`,
              )}
            </p>
            <ol>
              {result.results.map(
                ({ href, title, category, excerpt }, index) => (
                  <li key={`${href}-${index}`}>
                    <a
                      className="ui-link"
                      href={href}
                      onClick={() => dialog.current?.close()}
                    >
                      <bdi>{title}</bdi>
                    </a>
                    <small>{category}</small>
                    {excerpt && <p dir="auto">{excerpt}</p>}
                  </li>
                ),
              )}
            </ol>
          </>
        )}
        {offset > 0 && (
          <button
            type="button"
            className="ui-button ui-button--ghost"
            onClick={() => changeOffset(offset - 12)}
          >
            {t("Previous", "السابق", "Önceki")}
          </button>
        )}
        {result?.more && (
          <button
            type="button"
            className="ui-button ui-button--ghost"
            onClick={() => changeOffset(offset + 12)}
          >
            {t("Next", "التالي", "Sonraki")}
          </button>
        )}
      </dialog>
    </>
  );
}
