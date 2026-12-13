"use client";

import { useCallback, useEffect, useState } from "react";
import { adminHref, phrase, rowLabel } from "../../lib/admin/labels";
import { editorialKinds } from "../../lib/admin/editorial";
import { audienceKinds, portfolioTitles } from "../../lib/content/portfolio";
import type { Locale } from "../../lib/locales";
import { AdminForm, type AdminAction } from "./form";
import { AdminIcon } from "./admin-icon";
import { EditorialOperation } from "./editorial-controls";

type Audience = "professional" | "academic";
type Choice = {
  item_id: string;
  title: string;
  kind: string;
  featured: boolean;
};
type Entry = {
  audience: Audience;
  state: {
    revision: string | null;
    records: string[] | null;
    featured: string[] | null;
    cv_attachment: string | null;
    choices: Choice[];
  } | null;
  history: {
    id: string;
    created_at: string;
    is_draft: boolean;
    based_on: string | null;
  }[];
};
type Props = {
  locale: Locale;
  data: Entry[];
  published?: string;
  initialAudience: Audience;
  cvChoices: { id: string | null; content_item_id: string | null }[];
  save: AdminAction;
  activate: AdminAction;
};

export function PortfolioStudio({
  locale,
  data,
  published,
  initialAudience,
  cvChoices,
  save,
  activate,
}: Props) {
  const [audience, setAudience] = useState(initialAudience);
  const [dirty, setDirty] = useState<Partial<Record<Audience, boolean>>>({});
  const markDirty = useCallback((key: Audience, value: boolean) => {
    setDirty((current) =>
      current[key] === value ? current : { ...current, [key]: value },
    );
  }, []);
  const pending = Object.values(dirty).some(Boolean);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);
  return (
    <div className="editorial-studio portfolio-studio">
      <header className="b3-hero portfolio-header">
        <h1>
          {t("Portfolio Studio", "استوديو الملفات الشخصية", "Portföy Stüdyosu")}
        </h1>
        <a
          className="ui-button ui-button--outline"
          href={adminHref(locale, "portfolio/inventory")}
        >
          {t("Content readiness", "جاهزية المحتوى", "İçerik hazırlığı")}
        </a>
      </header>
      <div
        className="studio-switch portfolio-controls"
        role="group"
        aria-label={t("Portfolio audience", "جمهور الملف", "Portföy kitlesi")}
      >
        {data.map(({ audience: key }) => (
          <button
            key={key}
            type="button"
            className="ui-button ui-button--outline"
            aria-pressed={audience === key}
            onClick={() => setAudience(key)}
          >
            {portfolioTitles[key][locale]}
            {dirty[key] && " •"}
          </button>
        ))}
      </div>
      {data.map((entry) => (
        <section
          key={entry.audience}
          className="portfolio-audience"
          hidden={audience !== entry.audience}
        >
          {entry.state ? (
            <AudienceEditor
              key={entry.state.revision ?? "empty"}
              entry={{ ...entry, state: entry.state }}
              locale={locale}
              cvChoices={cvChoices}
              save={save}
              activate={activate}
              published={published === entry.audience}
              markDirty={markDirty}
            />
          ) : (
            <p role="status">
              {t(
                "Selection is unavailable.",
                "التحديد غير متاح.",
                "Seçim kullanılamıyor.",
              )}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

function AudienceEditor({
  entry: { audience, state, history },
  locale,
  cvChoices,
  save,
  activate,
  published,
  markDirty,
}: {
  entry: Entry & { state: NonNullable<Entry["state"]> };
  locale: Locale;
  cvChoices: Props["cvChoices"];
  save: AdminAction;
  activate: AdminAction;
  published: boolean;
  markDirty: (key: Audience, value: boolean) => void;
}) {
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const allowed: readonly string[] = ["profile", ...audienceKinds[audience]];
  const rows = state.choices.filter(({ kind }) => allowed.includes(kind));
  const original = (state.records ?? []).filter((id) =>
    rows.some((row) => row.item_id === id),
  );
  const [included, setIncluded] = useState(original);
  const [featured, setFeatured] = useState(
    state.featured ??
      rows
        .filter((row) => original.includes(row.item_id) && row.featured)
        .map((row) => row.item_id),
  );
  const [cv, setCv] = useState(state.cv_attachment ?? "");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [filter, setFilter] = useState("");
  const [view, setView] = useState<"table" | "cards">("table");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const visible = rows.filter(
    (row) =>
      (!kind || row.kind === kind) &&
      row.title
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale)) &&
      (!filter ||
        (filter === "included"
          ? included.includes(row.item_id)
          : filter === "featured"
            ? included.includes(row.item_id) && featured.includes(row.item_id)
            : !included.includes(row.item_id))),
  );
  const ordered = [
    ...included,
    ...rows.map((row) => row.item_id).filter((id) => !included.includes(id)),
  ];
  const sortVisible = (type: string) =>
    visible
      .filter((row) => row.kind === type)
      .toSorted(
        (a, b) => ordered.indexOf(a.item_id) - ordered.indexOf(b.item_id),
      );
  const dirty =
    JSON.stringify(included) !== JSON.stringify(original) ||
    rows.some(
      ({ item_id, featured: flag }) =>
        included.includes(item_id) &&
        featured.includes(item_id) !==
          (state.featured?.includes(item_id) ??
            (original.includes(item_id) && flag)),
    ) ||
    cv !== (state.cv_attachment ?? "");
  useEffect(() => markDirty(audience, dirty), [audience, dirty, markDirty]);
  const update = (next: string[]) => {
    setIncluded(next);
  };
  const move = (id: string, position: number) => {
    const next = included.filter((value) => value !== id);
    next.splice(Math.min(next.length, Math.max(0, position)), 0, id);
    update(next);
  };
  const reset = () => {
    setIncluded(original);
    setFeatured(
      state.featured ??
        rows
          .filter((row) => original.includes(row.item_id) && row.featured)
          .map((row) => row.item_id),
    );
    setCv(state.cv_attachment ?? "");
  };
  const labelType = (key: string) => {
    const label = editorialKinds.find(([value]) => value === key);
    return label ? rowLabel(locale, label) : key;
  };
  const includeLabel = t("Include", "تضمين", "Dahil et");
  const featureLabel = t("Feature", "تمييز", "Öne çıkar");
  const selectedFeature = included.filter((id) => featured.includes(id));
  const previewLink = (id: string) =>
    adminHref(locale, "portfolio/preview") +
    "?" +
    new URLSearchParams({ audience, revision: id });
  const publicLink = `/${locale}/${audience}`;
  const usableCvs = cvChoices.filter(
    (row) =>
      row.id && row.content_item_id && included.includes(row.content_item_id),
  );
  const membership = (row: Choice) => {
    const id = row.item_id;
    const position = included.indexOf(id);
    return (
      <div className="studio-actions portfolio-row-controls">
        <label>
          <input
            type="checkbox"
            aria-label={includeLabel + " · " + row.title}
            checked={position >= 0}
            disabled={position < 0 && included.length >= 80}
            onChange={() =>
              update(
                position >= 0
                  ? included.filter((item) => item !== id)
                  : [...included, id],
              )
            }
          />{" "}
          {includeLabel}
        </label>
        <button
          type="button"
          className="portfolio-star"
          aria-pressed={featured.includes(id) && position >= 0}
          disabled={position < 0}
          aria-label={featureLabel + " · " + row.title}
          title={featureLabel}
          onClick={() => {
            setFeatured(
              featured.includes(id)
                ? featured.filter((item) => item !== id)
                : [...featured, id],
            );
          }}
        >
          {featured.includes(id) && position >= 0 ? "★" : "☆"}
        </button>
        {position >= 0 && (
          <>
            <button
              type="button"
              className="ui-button ui-button--outline"
              disabled={!position}
              aria-label={
                t("Move up", "نقل لأعلى", "Yukarı taşı") + " · " + row.title
              }
              onClick={() => move(id, position - 1)}
            >
              ↑
            </button>
            <button
              type="button"
              className="ui-button ui-button--outline"
              disabled={position === included.length - 1}
              aria-label={
                t("Move down", "نقل لأسفل", "Aşağı taşı") + " · " + row.title
              }
              onClick={() => move(id, position + 1)}
            >
              ↓
            </button>
            <input
              type="number"
              min={1}
              max={included.length}
              step={1}
              key={position}
              defaultValue={position + 1}
              aria-label={t("Order", "الترتيب", "Sıra") + " · " + row.title}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onBlur={(event) => {
                const next = event.currentTarget.valueAsNumber;
                if (
                  Number.isInteger(next) &&
                  next >= 1 &&
                  next <= included.length &&
                  next !== position + 1
                )
                  move(id, next - 1);
                else event.currentTarget.value = String(position + 1);
              }}
            />
          </>
        )}
      </div>
    );
  };
  const drag = (row: Choice) => ({
    draggable: included.includes(row.item_id),
    onDragStart: (event: React.DragEvent) => {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("application/x-eng-bz-portfolio", row.item_id);
    },
    onDragOver: (event: React.DragEvent) => {
      if (
        event.dataTransfer.types.includes("application/x-eng-bz-portfolio") &&
        included.includes(row.item_id)
      )
        event.preventDefault();
    },
    onDrop: (event: React.DragEvent) => {
      const dragged = event.dataTransfer.getData(
        "application/x-eng-bz-portfolio",
      );
      if (!included.includes(dragged) || !included.includes(row.item_id))
        return;
      event.preventDefault();
      if (dragged !== row.item_id) move(dragged, included.indexOf(row.item_id));
    },
  });
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  const format = new Intl.NumberFormat(locale);
  const includedChange = included.filter((id) => !original.includes(id)).length;
  const excludedChange = original.filter((id) => !included.includes(id)).length;
  return (
    <>
      <div className="studio-panel portfolio-toolbar studio-actions">
        <AdminForm
          action={save}
          locale={locale}
          submit={t(
            "Save and preview draft",
            "حفظ المسودة ومعاينتها",
            "Taslağı kaydet ve önizle",
          )}
        >
          <input type="hidden" name="mode" value="draft" />
          <input type="hidden" name="audience" value={audience} />
          <input type="hidden" name="revision" value={state.revision ?? ""} />
          <input type="hidden" name="cv" value={cv} />
          {included.map((id, index) => (
            <div key={id} hidden>
              <input type="hidden" name="record" value={id} />
              <input type="hidden" name={"order-" + id} value={index + 1} />
            </div>
          ))}
          {selectedFeature.map((id) => (
            <input key={id} type="hidden" name="featured" value={id} />
          ))}
        </AdminForm>
        <span role="status">
          {dirty
            ? t(
                "Unsaved selections",
                "تحديدات غير محفوظة",
                "Kaydedilmemiş seçimler",
              )
            : published
              ? t("Selection published.", "نُشر التحديد.", "Seçim yayımlandı.")
              : t(
                  state.revision
                    ? "Viewing published settings"
                    : "No published selection",
                  state.revision
                    ? "عرض الإعدادات المنشورة"
                    : "لا يوجد تحديد منشور",
                  state.revision
                    ? "Yayımlanan ayarlar gösteriliyor"
                    : "Yayımlanan seçim yok",
                )}
        </span>
        {dirty && (
          <button type="button" className="ui-link" onClick={reset}>
            {t("Reset edits", "إعادة التعديلات", "Düzenlemeleri sıfırla")}
          </button>
        )}
        <button
          type="button"
          className="ui-button ui-button--outline"
          aria-pressed={historyOpen}
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          {t(
            "Audience revision history",
            "سجل إصدارات الجمهور",
            "Kitle sürüm geçmişi",
          )}
        </button>
        {state.revision && (
          <>
            <a
              className="ui-link"
              target="_blank"
              rel="noopener"
              href={publicLink}
            >
              {t(
                "Open published portfolio",
                "فتح الملف المنشور",
                "Yayımlanan portföyü aç",
              )}
            </a>
            <button
              type="button"
              className="ui-link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    new URL(publicLink, location.origin).href,
                  );
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied
                ? t("URL copied", "نُسخ الرابط", "URL kopyalandı")
                : t(
                    "Copy published URL",
                    "نسخ رابط الملف المنشور",
                    "Yayımlanan URL'yi kopyala",
                  )}
            </button>
          </>
        )}
      </div>
      <div className="portfolio-scroll">
        <h2>{portfolioTitles[audience][locale]}</h2>
        <p>
          {audience === "professional"
            ? t(
                "Curate projects, work and professional credentials.",
                "نسّق المشاريع والخبرات والمؤهلات المهنية.",
                "Projeleri, deneyimi ve mesleki belgeleri düzenleyin.",
              )
            : t(
                "Curate research, education and scholarly work.",
                "نسّق الأبحاث والتعليم والأعمال الأكاديمية.",
                "Araştırma, eğitim ve akademik çalışmaları düzenleyin.",
              )}
        </p>
        <dl className="studio-metrics">
          {(
            [
              [t("Eligible", "مؤهلة", "Uygun"), rows.length],
              [t("Included", "مضمّنة", "Dahil"), included.length],
              [t("Featured", "مميزة", "Öne çıkan"), selectedFeature.length],
              [
                t("Excluded", "مستبعدة", "Hariç"),
                rows.length - included.length,
              ],
            ] as const
          ).map(([label, count]) => (
            <div key={label}>
              <AdminIcon name="portfolio" />
              <dt>{label}</dt>
              <dd>{format.format(count)}</dd>
            </div>
          ))}
        </dl>
        {historyOpen ? (
          <section className="studio-panel portfolio-history">
            <h3>
              {t(
                "Draft and published selection",
                "المسودة والتحديد المنشور",
                "Taslak ve yayımlanan seçim",
              )}
            </h3>
            <p>
              {t("Added", "مضافة", "Eklenen")} {format.format(includedChange)} ·{" "}
              {t("Removed", "مستبعدة", "Çıkarılan")}{" "}
              {format.format(excludedChange)}
            </p>
            <ul>
              {history.map(({ id, created_at, is_draft, based_on }) => {
                const operation = is_draft
                  ? t(
                      "Publish this draft",
                      "نشر هذه المسودة",
                      "Bu taslağı yayımla",
                    )
                  : t(
                      "Restore this revision",
                      "استعادة هذا الإصدار",
                      "Bu sürümü geri yükle",
                    );
                return (
                  <li key={id}>
                    <a className="ui-link" href={previewLink(id)}>
                      {is_draft
                        ? t("Preview draft", "معاينة المسودة", "Taslağı önizle")
                        : t(
                            "Preview published revision",
                            "معاينة الإصدار المنشور",
                            "Yayımlanan sürümü önizle",
                          )}{" "}
                      ·{" "}
                      <time dateTime={created_at}>
                        {date.format(new Date(created_at))} UTC
                      </time>
                    </a>
                    {id === state.revision && (
                      <span className="studio-badge" data-tone="success">
                        {t("Live", "منشور حاليًا", "Yayında")}
                      </span>
                    )}
                    {!dirty &&
                      id !== state.revision &&
                      (!is_draft || based_on === state.revision) && (
                        <EditorialOperation
                          action={activate}
                          locale={locale}
                          label={operation}
                          confirmation={t(
                            "This changes the published selection for this audience.",
                            "سيغيّر هذا التحديد المنشور لهذا الجمهور.",
                            "Bu işlem bu kitle için yayımlanan seçimi değiştirir.",
                          )}
                        >
                          <input
                            type="hidden"
                            name="audience"
                            value={audience}
                          />
                          <input type="hidden" name="selection" value={id} />
                          <input
                            type="hidden"
                            name="revision"
                            value={state.revision ?? ""}
                          />
                        </EditorialOperation>
                      )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : (
          <>
            <section className="studio-panel portfolio-settings">
              <a
                className="ui-link"
                href={adminHref(locale, "cv")}
                target="_blank"
                rel="noopener"
              >
                {t(
                  "Owner CV downloads in CV Studio",
                  "تنزيلات المالك في استوديو السيرة الذاتية",
                  "Özgeçmiş Stüdyosu’nda sahip indirmeleri",
                )}
              </a>
              <label>
                {t(
                  "Approved public CV download",
                  "تنزيل السيرة الذاتية المعتمدة",
                  "Onaylı herkese açık CV indirmesi",
                )}
                <select
                  value={cv}
                  onChange={(event) => {
                    setCv(event.target.value);
                  }}
                >
                  <option value="">
                    {t(
                      "No public CV download",
                      "بدون تنزيل عام للسيرة الذاتية",
                      "Herkese açık CV indirmesi yok",
                    )}
                  </option>
                  {cv && !usableCvs.some((row) => row.id === cv) && (
                    <option value={cv}>
                      {t(
                        "Current selection · eligibility must be checked",
                        "التحديد الحالي · يلزم التحقق من الأهلية",
                        "Geçerli seçim · uygunluk kontrol edilmeli",
                      )}
                    </option>
                  )}
                  {usableCvs.map(({ id, content_item_id }) => (
                    <option key={id} value={id!}>
                      {
                        rows.find((row) => row.item_id === content_item_id)
                          ?.title
                      }{" "}
                      · {id?.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="admin-field-grid">
                <label>
                  {t(
                    "Search eligible records",
                    "البحث في السجلات المؤهلة",
                    "Uygun kayıtları ara",
                  )}
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <label>
                  {t("Record type", "نوع السجل", "Kayıt türü")}
                  <select
                    value={kind}
                    onChange={(event) => setKind(event.target.value)}
                  >
                    <option value="">
                      {t("All types", "كل الأنواع", "Tüm türler")}
                    </option>
                    {allowed.map((key) => (
                      <option value={key} key={key}>
                        {labelType(key)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Selection filter", "تصفية التحديد", "Seçim filtresi")}
                  <select
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                  >
                    <option value="">
                      {t("All records", "كل السجلات", "Tüm kayıtlar")}
                    </option>
                    <option value="included">
                      {t("Included", "مضمّنة", "Dahil")}
                    </option>
                    <option value="excluded">
                      {t("Excluded", "مستبعدة", "Hariç")}
                    </option>
                    <option value="featured">
                      {t("Featured", "مميزة", "Öne çıkan")}
                    </option>
                  </select>
                </label>
              </div>
              <div className="studio-actions portfolio-controls">
                <button
                  type="button"
                  className="ui-button ui-button--outline"
                  disabled={
                    !visible.some((row) => !included.includes(row.item_id)) ||
                    included.length >= 80
                  }
                  onClick={() =>
                    update(
                      [
                        ...included,
                        ...visible
                          .map((row) => row.item_id)
                          .filter((id) => !included.includes(id)),
                      ].slice(0, 80),
                    )
                  }
                >
                  {t(
                    "Include matching",
                    "تضمين المطابق",
                    "Eşleşenleri dahil et",
                  )}
                </button>
                <button
                  type="button"
                  className="ui-button ui-button--outline"
                  disabled={
                    !visible.some((row) => included.includes(row.item_id))
                  }
                  onClick={() =>
                    update(
                      included.filter(
                        (id) => !visible.some((row) => row.item_id === id),
                      ),
                    )
                  }
                >
                  {t(
                    "Exclude matching",
                    "استبعاد المطابق",
                    "Eşleşenleri çıkar",
                  )}
                </button>
                <button
                  type="button"
                  className="ui-button ui-button--outline"
                  aria-pressed={view === "table"}
                  onClick={() => setView("table")}
                >
                  {t("Table", "جدول", "Tablo")}
                </button>
                <button
                  type="button"
                  className="ui-button ui-button--outline"
                  aria-pressed={view === "cards"}
                  onClick={() => setView("cards")}
                >
                  {t("Cards", "بطاقات", "Kartlar")}
                </button>
              </div>
            </section>
            {!visible.length && (
              <p className="studio-state">
                {t(
                  "No eligible records match.",
                  "لا توجد سجلات مؤهلة مطابقة.",
                  "Eşleşen uygun kayıt yok.",
                )}
              </p>
            )}
            {allowed.map((type) => {
              const list = sortVisible(type);
              if (!list.length) return null;
              return (
                <section key={type} className="portfolio-group">
                  <h3>{labelType(type)}</h3>
                  {view === "cards" ? (
                    <ul className="studio-grid">
                      {list.map((row) => (
                        <li
                          className="studio-card studio-panel"
                          key={row.item_id}
                          {...drag(row)}
                        >
                          <strong>
                            <bdi>{row.title}</bdi>
                          </strong>
                          {membership(row)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div
                      className="studio-panel admin-table"
                      role="region"
                      tabIndex={0}
                      aria-label={labelType(type)}
                    >
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">{t("Record", "السجل", "Kayıt")}</th>
                            <th scope="col">
                              {t(
                                "Selection and order",
                                "التحديد والترتيب",
                                "Seçim ve sıra",
                              )}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((row) => (
                            <tr key={row.item_id} {...drag(row)}>
                              <th scope="row">
                                <bdi>{row.title}</bdi>
                              </th>
                              <td>{membership(row)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </>
  );
}
