"use client";

import { useState } from "react";
import type { Locale } from "../../lib/locales";
import { phrase } from "../../lib/admin/labels";

export function CardShare({ locale, url }: { locale: Locale; url: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  return (
    <div className="record-actions">
      <button
        type="button"
        className="ui-button ui-button--outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {t("Copy link", "نسخ الرابط", "Bağlantıyı kopyala")}
      </button>
      <button
        type="button"
        className="ui-button ui-button--outline"
        onClick={async () => {
          if (!navigator.share) {
            setCopied(false);
            return;
          }
          try {
            await navigator.share({ url });
          } catch {
            setCopied(false);
          }
        }}
      >
        {t("Share", "مشاركة", "Paylaş")}
      </button>
      {copied !== null && (
        <p role="status">
          {copied
            ? t("Link copied.", "نُسخ الرابط.", "Bağlantı kopyalandı.")
            : t(
                "Select and copy the link below.",
                "حدّد الرابط أدناه وانسخه.",
                "Aşağıdaki bağlantıyı seçip kopyalayın.",
              )}
        </p>
      )}
      <a className="ui-link" dir="ltr" href={url}>
        {url}
      </a>
    </div>
  );
}
