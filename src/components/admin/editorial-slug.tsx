"use client";

import { useId, useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

export function EditorialSlug({
  locale,
  draftId,
}: {
  locale: Locale;
  draftId: string;
}) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const hint = useId();

  function generate() {
    const segment = title
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/[ıİ]/g, "i")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 87)
      .replace(/-$/g, "");
    setSlug(`${segment || "record"}-${draftId.slice(0, 8)}`);
  }

  return (
    <>
      <label>
        {phrase(
          locale,
          "Text for URL suggestion",
          "نص لاقتراح الرابط",
          "URL önerisi için metin",
        )}
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={180}
        />
      </label>
      <label>
        {phrase(locale, "URL identifier", "معرّف الرابط", "URL tanımlayıcısı")}
        <input
          name="slug"
          required
          dir="ltr"
          maxLength={100}
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          aria-describedby={hint}
        />
      </label>
      <button
        type="button"
        className="ui-button ui-button--outline"
        onClick={generate}
      >
        {phrase(
          locale,
          "Suggest URL identifier",
          "اقتراح معرّف للرابط",
          "URL tanımlayıcısı öner",
        )}
      </button>
      <p className="admin-note" id={hint}>
        {phrase(
          locale,
          "Use lowercase Latin letters, digits and hyphens.",
          "استخدم أحرفًا لاتينية صغيرة وأرقامًا وشرطات.",
          "Küçük Latin harfleri, rakamlar ve kısa çizgi kullanın.",
        )}
      </p>
    </>
  );
}
