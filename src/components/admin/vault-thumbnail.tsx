"use client";

import { useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

export function VaultThumbnail({ locale, id }: { locale: Locale; id: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p className="admin-note">
        {phrase(
          locale,
          "Private preview unavailable",
          "المعاينة الخاصة غير متاحة",
          "Özel önizleme kullanılamıyor",
        )}
      </p>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/owner/vault/${id}/preview`}
      alt=""
      className="vault-thumbnail"
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
