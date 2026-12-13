"use client";

import { useState, type ReactNode } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

export function CvSectionControls({
  locale,
  initial,
}: {
  locale: Locale;
  initial: { key: string; label: string; visible: boolean }[];
}) {
  const [rows, setRows] = useState(initial);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const transfer = "application/x-eng-bz-cv-section";
  function move(key: string, index: number) {
    const entry = rows.find((row) => row.key === key);
    if (!entry) return;
    const next = rows.filter((row) => row.key !== key);
    next.splice(index, 0, entry);
    setRows(next);
    // Notify the surrounding form after the updated hidden positions commit.
    requestAnimationFrame(() =>
      document
        .getElementById("cv-section-position-" + key)
        ?.dispatchEvent(new Event("input", { bubbles: true })),
    );
  }
  return (
    <div className="cv-pro-section-list">
      {rows.map(({ key, label, visible }, index) => (
        <div
          key={key}
          className="studio-actions"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData(transfer, key);
            event.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes(transfer))
              event.preventDefault();
          }}
          onDrop={(event) => {
            const id = event.dataTransfer.getData(transfer);
            if (id) {
              event.preventDefault();
              move(id, index);
            }
          }}
        >
          <label>
            <input
              type="checkbox"
              name={"include-" + key}
              defaultChecked={visible}
            />
            {label}
          </label>
          <button
            type="button"
            className="ui-button ui-button--outline"
            disabled={index === 0}
            aria-label={
              t("Move up", "نقل لأعلى", "Yukarı taşı") + " · " + label
            }
            onClick={() => move(key, index - 1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="ui-button ui-button--outline"
            disabled={index === rows.length - 1}
            aria-label={
              t("Move down", "نقل لأسفل", "Aşağı taşı") + " · " + label
            }
            onClick={() => move(key, index + 1)}
          >
            ↓
          </button>
          <input
            type="hidden"
            id={"cv-section-position-" + key}
            name={"position-" + key}
            value={index + 1}
          />
          <input
            type="number"
            key={index}
            min={1}
            max={rows.length}
            defaultValue={index + 1}
            aria-label={t("Position", "الترتيب", "Sıra") + " · " + label}
            onBlur={(event) => {
              const value = event.currentTarget.valueAsNumber;
              if (
                Number.isInteger(value) &&
                value >= 1 &&
                value <= rows.length &&
                value !== index + 1
              )
                move(key, value - 1);
              else event.currentTarget.value = String(index + 1);
            }}
          />
        </div>
      ))}
    </div>
  );
}

export function CvRecordSearch({
  locale,
  records,
}: {
  locale: Locale;
  records: { id: string; label: string; children: ReactNode }[];
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase(locale);
  const match = (label: string) =>
    label.toLocaleLowerCase(locale).includes(needle);
  return (
    <>
      <label>
        {phrase(
          locale,
          "Search reviewed content",
          "البحث في المحتوى المُراجع",
          "İncelenmiş içerikte ara",
        )}
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {!records.some((row) => match(row.label)) && (
        <p role="status">
          {phrase(
            locale,
            "No matching records.",
            "لا توجد سجلات مطابقة.",
            "Eşleşen kayıt yok.",
          )}
        </p>
      )}
      {records.map((row) => (
        <div key={row.id} hidden={!match(row.label)}>
          {row.children}
        </div>
      ))}
    </>
  );
}
