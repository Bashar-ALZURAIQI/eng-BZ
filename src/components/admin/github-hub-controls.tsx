"use client";

import { useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

const intervals = ["6", "12", "24", "168"];

export function GitHubInterval({
  locale,
  hours,
}: {
  locale: Locale;
  hours: number | null;
}) {
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const initial = String(hours ?? "");
  const [preset, setPreset] = useState(
    intervals.includes(initial) ? initial : initial ? "custom" : "",
  );
  const [custom, setCustom] = useState(initial || "24");
  return (
    <div className="admin-field-grid">
      <label>
        {t("Synchronization interval", "فترة المزامنة", "Eşitleme aralığı")}
        <select
          value={preset}
          onChange={(event) => setPreset(event.target.value)}
        >
          <option value="">{t("Disabled", "معطّلة", "Devre dışı")}</option>
          {intervals.slice(0, 3).map((value) => (
            <option key={value} value={value}>
              {t(`${value} hours`, `${value} ساعات`, `${value} saat`)}
            </option>
          ))}
          <option value="168">{t("Weekly", "أسبوعيًا", "Haftalık")}</option>
          <option value="custom">{t("Custom", "مخصّصة", "Özel")}</option>
        </select>
      </label>
      {preset === "custom" ? (
        <label>
          {t(
            "Hours (1–168, blank to disable)",
            "الساعات (1–168، اتركه فارغًا للتعطيل)",
            "Saat (1–168, devre dışı bırakmak için boş bırakın)",
          )}
          <input
            type="number"
            name="hours"
            dir="ltr"
            min={1}
            max={168}
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
          />
        </label>
      ) : (
        <input type="hidden" name="hours" value={preset} />
      )}
    </div>
  );
}

export function GitHubProjectPicker({
  locale,
  projects,
}: {
  locale: Locale;
  projects: readonly { id: string; name: string }[];
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const needle = query.trim().toLocaleLowerCase(locale);
  const visible = projects.filter(
    ({ id, name }) =>
      id === selected || name.toLocaleLowerCase(locale).includes(needle),
  );
  return (
    <div className="admin-field-grid">
      <label>
        {phrase(
          locale,
          "Search eligible projects",
          "ابحث في المشاريع المؤهلة",
          "Uygun projeleri ara",
        )}
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <label>
        {phrase(
          locale,
          "Link approved evidence to a project",
          "ربط الدليل المعتمد بمشروع",
          "Onaylı kanıtı projeye bağla",
        )}
        <select
          name="project"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">
            {phrase(locale, "No project", "دون مشروع", "Proje yok")}
          </option>
          {visible.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
