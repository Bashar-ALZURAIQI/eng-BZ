"use client";

import { useRef, useState } from "react";
import type { z } from "zod";
import type { adminActivitySchema } from "../../lib/admin/data";
import { adminHref, phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { ActivityTime } from "./activity-time";
import { AdminIcon } from "./admin-icon";
import { auditEventLabel, auditRecordLabel } from "./audit-event-label";

type Event = z.infer<typeof adminActivitySchema>[number];
const icons = {
  create: "content",
  change: "drafts",
  approval: "ready",
  publish: "published",
  warning: "pendingReview",
  danger: "activity",
};

export function AuditEvents({
  events,
  locale,
  timeline,
}: {
  events: Event[];
  locale: Locale;
  timeline: boolean;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [selected, setSelected] = useState<Event | null>(null);
  const [feedback, setFeedback] = useState("");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const labels = {
    action: t("Action", "الإجراء", "İşlem"),
    record: t("Record type", "نوع السجل", "Kayıt türü"),
    actor: t("Actor", "المنفّذ", "Kullanıcı"),
    time: t("Time", "الوقت", "Zaman"),
    details: t("Event details", "تفاصيل الحدث", "Etkinlik ayrıntıları"),
    missing: t("Unrecorded", "غير مسجّل", "Kaydedilmedi"),
  };
  const action = (event: Event) => {
    const { label, tone } = auditEventLabel(locale, event.action);
    return (
      <span className="audit-action" data-tone={tone}>
        <AdminIcon name={icons[tone]} />
        {label}
      </span>
    );
  };
  const detailButton = (event: Event) => (
    <button
      type="button"
      className="audit-detail-button ui-button ui-button--outline"
      aria-haspopup="dialog"
      onClick={(click) => {
        trigger.current = click.currentTarget;
        setSelected(event);
        setFeedback("");
        drawer.current?.showModal();
      }}
    >
      {labels.details}
    </button>
  );
  const copy = (value: string, label: string) => (
    <button
      className="ui-button ui-button--outline"
      type="button"
      aria-label={t("Copy", "نسخ", "Kopyala") + " · " + label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setFeedback(t("Copied", "تم النسخ", "Kopyalandı"));
        } catch {
          setFeedback(
            t(
              "Copy unavailable. Select the identifier to copy it.",
              "تعذّر النسخ. حدّد المعرّف لنسخه.",
              "Kopyalanamadı. Kimliği seçerek kopyalayın.",
            ),
          );
        }
      }}
    >
      {t("Copy", "نسخ", "Kopyala")}
    </button>
  );
  const recordHref =
    selected?.entity_id &&
    (selected.entity_type === "content_item" ||
      selected.entity_type === "media_asset")
      ? adminHref(
          locale,
          (selected.entity_type === "content_item" ? "content/" : "vault/") +
            selected.entity_id,
        )
      : null;
  const eventId = t("Event ID", "معرّف الحدث", "Etkinlik kimliği");
  const recordId = t("Record ID", "معرّف السجل", "Kayıt kimliği");

  return (
    <>
      {timeline ? (
        <ol className="audit-timeline">
          {events.map((event) => (
            <li key={event.id}>
              <div>
                {action(event)}
                <p>
                  <bdi>{auditRecordLabel(locale, event.entity_type)}</bdi> ·{" "}
                  <bdi>{event.actor ?? labels.missing}</bdi>
                </p>
              </div>
              <ActivityTime locale={locale} value={event.created_at} compact />
              {detailButton(event)}
            </li>
          ))}
        </ol>
      ) : (
        <table className="audit-table" role="table">
          <thead role="rowgroup">
            <tr role="row">
              {[
                labels.action,
                labels.record,
                labels.actor,
                labels.time,
                labels.details,
              ].map((label) => (
                <th key={label} scope="col" role="columnheader">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {events.map((event) => (
              <tr key={event.id} role="row">
                <td role="cell" data-label={labels.action}>
                  {action(event)}
                </td>
                <td role="cell" data-label={labels.record}>
                  <bdi>{auditRecordLabel(locale, event.entity_type)}</bdi>
                </td>
                <td role="cell" data-label={labels.actor}>
                  <bdi>{event.actor ?? labels.missing}</bdi>
                </td>
                <td role="cell" data-label={labels.time}>
                  <ActivityTime
                    locale={locale}
                    value={event.created_at}
                    compact
                  />
                </td>
                <td role="cell" data-label={labels.details}>
                  {detailButton(event)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <dialog
        ref={drawer}
        className="audit-drawer"
        aria-labelledby="audit-drawer-heading"
        onClose={() => trigger.current?.focus()}
      >
        <header>
          <h2 id="audit-drawer-heading">{labels.details}</h2>
          <button
            type="button"
            className="ui-button ui-button--outline"
            onClick={() => drawer.current?.close()}
          >
            {t("Close", "إغلاق", "Kapat")}
          </button>
        </header>
        {selected && (
          <>
            <dl>
              <dt>{labels.action}</dt>
              <dd>{action(selected)}</dd>
              <dt>{t("Action code", "رمز الإجراء", "İşlem kodu")}</dt>
              <dd>
                <bdi>{selected.action}</bdi>
              </dd>
              <dt>{labels.record}</dt>
              <dd>
                <bdi>{auditRecordLabel(locale, selected.entity_type)}</bdi>
              </dd>
              <dt>{labels.actor}</dt>
              <dd>
                <bdi>{selected.actor ?? labels.missing}</bdi>
              </dd>
              <dt>{t("Local time", "التوقيت المحلي", "Yerel saat")}</dt>
              <dd>
                <ActivityTime
                  locale={locale}
                  value={selected.created_at}
                  compact
                />
              </dd>
              <dt>
                {t(
                  "Original timestamp",
                  "وقت الحدث الأصلي",
                  "Özgün zaman damgası",
                )}
              </dt>
              <dd>
                <bdi dir="ltr">{selected.created_at}</bdi>
              </dd>
              <dt>{eventId}</dt>
              <dd>
                <bdi dir="ltr">{selected.id}</bdi>
                {copy(selected.id, eventId)}
              </dd>
              {selected.entity_id && (
                <>
                  <dt>{recordId}</dt>
                  <dd>
                    <bdi dir="ltr">{selected.entity_id}</bdi>
                    {copy(selected.entity_id, recordId)}
                  </dd>
                </>
              )}
            </dl>
            <p role="status">{feedback}</p>
            {recordHref && (
              <a className="ui-link" href={recordHref}>
                {t("Open record", "فتح السجل", "Kaydı aç")}
              </a>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
