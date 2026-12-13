"use client";

import { useRef, useState, type ReactNode } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

export function PortfolioPreviewFrame({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const [size, setSize] = useState("desktop");
  const [failed, setFailed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  return (
    <>
      <div
        className="studio-actions portfolio-controls"
        role="group"
        aria-label={t("Preview size", "حجم المعاينة", "Önizleme boyutu")}
      >
        {(
          [
            ["desktop", t("Desktop", "حاسوب", "Masaüstü")],
            ["tablet", t("Tablet", "جهاز لوحي", "Tablet")],
            ["mobile", t("Mobile", "هاتف", "Telefon")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="ui-button ui-button--outline"
            aria-pressed={size === key}
            onClick={() => setSize(key)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="ui-button ui-button--outline"
          onClick={async () => {
            try {
              await frame.current?.requestFullscreen();
              setFailed(false);
            } catch {
              setFailed(true);
            }
          }}
        >
          {t("Full screen", "ملء الشاشة", "Tam ekran")}
        </button>
        {failed && (
          <span role="status">
            {t(
              "Full screen is unavailable.",
              "ملء الشاشة غير متاح.",
              "Tam ekran kullanılamıyor.",
            )}
          </span>
        )}
      </div>
      <div ref={frame} className="portfolio-preview-frame" data-size={size}>
        {children}
      </div>
    </>
  );
}
