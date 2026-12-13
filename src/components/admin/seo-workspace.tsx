"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import type { AdminReferences } from "../../lib/admin/editorial";
import { adminHref, phrase } from "../../lib/admin/labels";
import {
  asObject,
  validateStudio,
  type StudioValue,
  type studioVersions,
} from "../../lib/admin/studio";
import { locales, type Locale } from "../../lib/locales";
import { defaultSeoConfig, validateSeoConfig } from "../../lib/seo/seo";
import { AdminIcon } from "./admin-icon";
import { EditorialOperation } from "./editorial-controls";
import { AdminFeedback, type AdminAction } from "./form";
import { SeoDraftPreview } from "./seo-draft-preview";
import { StudioField, studioLabel } from "./studio-fields";
import { useWorkspaceSplit } from "./workspace-split";

const sections = [
  "identity",
  "siteDefaults",
  "routes",
  "redirects",
  "indexingPolicy",
] as const;
const modes = [
  ["edit", "Edit", "تحرير", "Düzenle", "drafts"],
  ["preview", "Preview", "معاينة", "Önizleme", "seo"],
  ["split", "Split view", "عرض مقسوم", "Bölünmüş görünüm", "sidebar"],
  ["history", "Version history", "سجل الإصدارات", "Sürüm geçmişi", "activity"],
] as const;

type Versions = z.infer<typeof studioVersions>;
type Props = {
  locale: Locale;
  data: Versions;
  selected: Versions["live"];
  media: AdminReferences["media"];
  action: AdminAction;
};

function differences(
  previous: StudioValue | undefined,
  current: StudioValue | undefined,
  path: string[] = [],
): {
  path: string[];
  previous: StudioValue | undefined;
  current: StudioValue | undefined;
}[] {
  if (Object.is(previous, current)) return [];
  if (
    previous &&
    current &&
    typeof previous === "object" &&
    typeof current === "object" &&
    Array.isArray(previous) === Array.isArray(current)
  ) {
    const before = asObject(
      Array.isArray(previous) ? Object.assign({}, previous) : previous,
    );
    const after = asObject(
      Array.isArray(current) ? Object.assign({}, current) : current,
    );
    return Array.from(
      new Set([...Object.keys(before), ...Object.keys(after)]),
    ).flatMap((key) => differences(before[key], after[key], [...path, key]));
  }
  return [{ path, previous, current }];
}

export function SeoWorkspace(props: Props) {
  const [mode, setMode] = useState<(typeof modes)[number][0]>("edit");
  const [section, setSection] = useState<(typeof sections)[number]>("identity");
  const [language, setLanguage] = useState<Locale>(props.locale);
  const [fieldLanguage, setFieldLanguage] = useState<Locale>(props.locale);
  const [route, setRoute] = useState("home");
  const [mobile, setMobile] = useState(false);
  return (
    <SeoDraft
      key={props.selected.id}
      {...props}
      mode={mode}
      setMode={setMode}
      section={section}
      setSection={setSection}
      language={language}
      setLanguage={setLanguage}
      fieldLanguage={fieldLanguage}
      setFieldLanguage={setFieldLanguage}
      route={route}
      setRoute={setRoute}
      mobile={mobile}
      setMobile={setMobile}
    />
  );
}

function SeoDraft({
  locale,
  data,
  selected,
  media,
  action,
  mode,
  setMode,
  section,
  setSection,
  language,
  setLanguage,
  fieldLanguage,
  setFieldLanguage,
  route,
  setRoute,
  mobile,
  setMobile,
}: Props & {
  mode: (typeof modes)[number][0];
  setMode: (mode: (typeof modes)[number][0]) => void;
  section: (typeof sections)[number];
  setSection: (section: (typeof sections)[number]) => void;
  language: Locale;
  setLanguage: (locale: Locale) => void;
  fieldLanguage: Locale;
  setFieldLanguage: (locale: Locale) => void;
  route: string;
  setRoute: (route: string) => void;
  mobile: boolean;
  setMobile: (mobile: boolean) => void;
}) {
  const split = useWorkspaceSplit(mode === "split");
  const initial = asObject(selected.config);
  const [draft, setDraft] = useState(initial);
  const [compared, setCompared] = useState(data.live.id);
  const config = JSON.stringify(draft);
  const dirty = config !== JSON.stringify(initial);
  const baseline = asObject(defaultSeoConfig as StudioValue);
  const validation = validateSeoConfig(draft);
  const eligibility = validateStudio("seo", draft);
  const page = validation.success
    ? (validation.data.routes.find((entry) => entry.route === route) ??
      validation.data.routes[0])
    : null;
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const form = useRef<HTMLFormElement>(null);
  const locked = useRef(false);
  const [attempt, save, pending] = useActionState(
    async (
      _previous: { result: Awaited<ReturnType<AdminAction>>; config: string },
      input: FormData,
    ) => {
      try {
        return {
          result: await action({}, input),
          config: String(input.get("config")),
        };
      } finally {
        locked.current = false;
      }
    },
    { result: {}, config: "" },
  );
  const failed =
    attempt.config === config &&
    attempt.result.state &&
    attempt.result.state !== "saved";
  const warn = t(
    "Leave without saving SEO changes?",
    "هل تريد المغادرة دون حفظ تعديلات تهيئة البحث؟",
    "SEO değişikliklerini kaydetmeden ayrılsın mı?",
  );
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== "s" ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      if (!event.repeat && dirty && !pending) form.current?.requestSubmit();
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [dirty, pending]);

  useEffect(() => {
    if (!dirty) return;
    let allowed = false;
    const unload = (event: BeforeUnloadEvent) => {
      if (!allowed) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const navigate = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        !(event.target instanceof Element)
      )
        return;
      const anchor = event.target.closest("a[href]");
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        (anchor.target && anchor.target !== "_self") ||
        anchor.hasAttribute("download")
      )
        return;
      if (!window.confirm(warn)) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        allowed = true;
        window.setTimeout(() => {
          allowed = false;
        }, 1500);
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty, warn]);

  const title = t("SEO Studio", "استوديو تهيئة البحث", "SEO Stüdyosu");
  const labels = {
    publish: t("Publish this draft", "نشر هذه المسودة", "Bu taslağı yayımla"),
    restore: t(
      "Restore and publish version",
      "استعادة الإصدار ونشره",
      "Sürümü geri yükle ve yayımla",
    ),
    baseline: t(
      "Restore the approved baseline",
      "استعادة الإعداد المعتمد",
      "Onaylı temele dön",
    ),
  };
  const confirmation = {
    publish: t(
      "This replaces the current published SEO configuration.",
      "سيحل هذا الإعداد محل إعداد تهيئة البحث المنشور حاليًا.",
      "Bu yapılandırma yayımdaki SEO ayarlarının yerini alır.",
    ),
    restore: t(
      "This restores the selected version as the published configuration.",
      "سيصبح الإصدار المحدد هو الإعداد المنشور.",
      "Seçilen sürüm yayımdaki yapılandırma olarak geri yüklenir.",
    ),
    baseline: t(
      "This publishes the approved baseline configuration.",
      "سيُنشر الإعداد الأساسي المعتمد.",
      "Onaylı temel yapılandırma yayımlanır.",
    ),
  };
  const operation = (kind: keyof typeof labels, id: string) => (
    <EditorialOperation
      action={action}
      locale={locale}
      label={labels[kind]}
      confirmation={confirmation[kind]}
    >
      <input name="operation" type="hidden" value={kind} />
      <input name="source" type="hidden" value={id} />
      <input name="live" type="hidden" value={data.live.id} />
    </EditorialOperation>
  );
  const comparison =
    data.versions.find((entry) => entry.id === compared) ?? data.live;
  const changes =
    mode === "history" ? differences(comparison.config, draft) : [];
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  const describe = (value: StudioValue | undefined) =>
    typeof value === "string" ? value : (JSON.stringify(value) ?? "—");

  return (
    <div className="seo-workspace" data-mode={mode}>
      <header className="seo-toolbar b3-surface">
        <h1>{title}</h1>
        <form
          className="seo-row"
          action={save}
          ref={form}
          onSubmit={(event) => {
            if (locked.current || pending || !dirty) {
              event.preventDefault();
              return;
            }
            locked.current = true;
          }}
        >
          <input name="operation" type="hidden" value="save" />
          <input name="source" type="hidden" value={selected.id} />
          <input name="live" type="hidden" value={data.live.id} />
          <input name="config" type="hidden" value={config} />
          <span
            role="status"
            className="seo-state"
            data-attention={Boolean(dirty || failed)}
          >
            {pending
              ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
              : failed
                ? t("Save failed", "فشل الحفظ", "Kaydedilemedi")
                : dirty
                  ? t(
                      "Unsaved changes",
                      "تغييرات غير محفوظة",
                      "Kaydedilmemiş değişiklikler",
                    )
                  : t("Saved", "محفوظ", "Kaydedildi")}
          </span>
          <button
            className="ui-button seo-save"
            disabled={pending || !dirty}
            aria-keyshortcuts="Control+S Meta+S"
          >
            {t("Save as draft", "حفظ كمسودة", "Taslak olarak kaydet")}
          </button>
        </form>
        {failed && <AdminFeedback locale={locale} result={attempt.result} />}
      </header>
      <nav
        className="seo-modes"
        aria-label={t(
          "Workspace view",
          "عرض مساحة العمل",
          "Çalışma alanı görünümü",
        )}
      >
        {modes.map(([key, en, ar, tr, icon]) => (
          <button
            type="button"
            key={key}
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            <AdminIcon name={icon} /> {t(en, ar, tr)}
          </button>
        ))}
      </nav>
      <div className="seo-panes" ref={split}>
        <section
          className="seo-pane"
          hidden={mode !== "edit" && mode !== "split"}
          tabIndex={0}
          aria-label={t("SEO editor", "محرر تهيئة البحث", "SEO düzenleyicisi")}
        >
          <fieldset
            className="seo-editable"
            data-language={fieldLanguage}
            disabled={pending}
            aria-label={t("SEO fields", "حقول تهيئة البحث", "SEO alanları")}
          >
            <nav
              className="seo-sections"
              aria-label={t("Settings section", "قسم الإعدادات", "Ayar bölümü")}
            >
              {sections.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={section === key}
                  onClick={() => setSection(key)}
                >
                  {studioLabel(locale, key)}
                </button>
              ))}
            </nav>
            {section !== "redirects" && section !== "indexingPolicy" && (
              <div
                className="seo-sections"
                role="group"
                aria-label={t(
                  "Editing language",
                  "لغة التحرير",
                  "Düzenleme dili",
                )}
              >
                {(Object.keys(locales) as Locale[]).map((key) => (
                  <button
                    type="button"
                    key={key}
                    lang={key}
                    aria-pressed={fieldLanguage === key}
                    onClick={() => setFieldLanguage(key)}
                  >
                    {locales[key].label}
                  </button>
                ))}
              </div>
            )}
            {!eligibility.success && (
              <details className="admin-card b3-surface">
                <summary>
                  {t(
                    "Some values need attention",
                    "تتطلب بعض القيم تعديلًا",
                    "Bazı değerleri düzeltin",
                  )}
                </summary>
                <ul>
                  {eligibility.issues.slice(0, 8).map((issue, index) => (
                    <li key={index}>
                      {issue.path
                        .split(".")
                        .filter(Boolean)
                        .map((part) => studioLabel(locale, part))
                        .join(" · ") || title}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <StudioField
              name={section}
              value={draft[section]}
              original={baseline[section]}
              path={[]}
              locale={locale}
              media={media}
              change={(value) => setDraft({ ...draft, [section]: value })}
              resetText={t(
                "Reset section to baseline",
                "إعادة القسم إلى الإعداد الأساسي",
                "Bölümü temel ayara döndür",
              )}
            />
          </fieldset>
        </section>
        <section
          className="seo-pane"
          hidden={mode !== "preview" && mode !== "split"}
          tabIndex={0}
          aria-label={t("Draft preview", "معاينة المسودة", "Taslak önizlemesi")}
        >
          <div className="seo-preview-controls admin-field-grid">
            <label>
              {t("Language", "اللغة", "Dil")}
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value as Locale)}
              >
                {Object.entries(locales).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Page", "الصفحة", "Sayfa")}
              <select
                value={page?.route ?? route}
                onChange={(event) => setRoute(event.target.value)}
              >
                {(validation.success
                  ? validation.data.routes
                  : defaultSeoConfig.routes
                ).map((entry) => (
                  <option key={entry.route} value={entry.route}>
                    {studioLabel(locale, entry.route)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Device", "الجهاز", "Cihaz")}
              <select
                value={mobile ? "mobile" : "desktop"}
                onChange={(event) => setMobile(event.target.value === "mobile")}
              >
                <option value="desktop">
                  {t("Desktop", "حاسوب", "Masaüstü")}
                </option>
                <option value="mobile">{t("Mobile", "هاتف", "Telefon")}</option>
              </select>
            </label>
          </div>
          {eligibility.success && validation.success && page ? (
            <SeoDraftPreview
              config={validation.data}
              page={page}
              locale={language}
              mobile={mobile}
            />
          ) : (
            <p role="status">
              {t(
                "Correct the draft values to update the preview.",
                "صحح قيم المسودة لتحديث المعاينة.",
                "Önizlemeyi güncellemek için taslak değerlerini düzeltin.",
              )}
            </p>
          )}
        </section>
        <section
          className="seo-pane seo-history"
          hidden={mode !== "history"}
          tabIndex={0}
          aria-label={t("Version history", "سجل الإصدارات", "Sürüm geçmişi")}
        >
          <div className="admin-card b3-surface">
            <h2>
              {t(
                "Version comparison",
                "مقارنة الإصدارات",
                "Sürüm karşılaştırması",
              )}
            </h2>
            <p>
              {t("Selected revision", "الإصدار المختار", "Seçili sürüm")}{" "}
              {selected.revision} ·{" "}
              {t("Published revision", "الإصدار المنشور", "Yayımlanan sürüm")}{" "}
              {data.live.revision}
            </p>
            <label>
              {t(
                "Compare current edits with",
                "قارن التعديلات الحالية مع",
                "Geçerli düzenlemelerin karşılaştırılacağı sürüm",
              )}
              <select
                value={comparison.id}
                onChange={(event) => setCompared(event.target.value)}
              >
                {[
                  data.live,
                  ...data.versions.filter(({ id }) => id !== data.live.id),
                ].map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.revision}{" "}
                    {entry.id === data.live.id
                      ? t("· Published", "· منشور", "· Yayında")
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            {!changes.length ? (
              <p>{t("No differences", "لا توجد فروق", "Fark yok")}</p>
            ) : (
              <ul className="seo-differences">
                {changes.map(({ path, previous, current }) => (
                  <li key={path.join(".")}>
                    <strong>
                      {path
                        .map((part) => studioLabel(locale, part))
                        .join(" · ")}
                    </strong>
                    <dl>
                      <div>
                        <dt>
                          {t(
                            "Compared version",
                            "الإصدار المقارن",
                            "Karşılaştırılan sürüm",
                          )}
                        </dt>
                        <dd>
                          <bdi>{describe(previous)}</bdi>
                        </dd>
                      </div>
                      <div>
                        <dt>
                          {t(
                            "Current edits",
                            "التعديلات الحالية",
                            "Geçerli düzenlemeler",
                          )}
                        </dt>
                        <dd>
                          <bdi>{describe(current)}</bdi>
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="admin-card b3-surface">
            <h2>
              {t(
                "Published configuration and versions",
                "الإعداد المنشور والإصدارات",
                "Yayımlanan yapılandırma ve sürümler",
              )}
            </h2>
            {dirty ? (
              <p>
                {t(
                  "Save your edits before publishing or restoring.",
                  "احفظ التعديلات قبل النشر أو الاستعادة.",
                  "Yayımlamadan veya geri yüklemeden önce düzenlemelerinizi kaydedin.",
                )}
              </p>
            ) : (
              <div className="seo-row">
                {selected.status === "draft" &&
                  operation("publish", selected.id)}
                {operation("baseline", data.live.id)}
              </div>
            )}
            <ul className="admin-activity">
              {data.versions.map((entry) => (
                <li key={entry.id}>
                  <a
                    className="ui-link"
                    aria-current={selected.id === entry.id ? "page" : undefined}
                    href={adminHref(locale, "seo") + "?revision=" + entry.id}
                  >
                    {t("Revision", "الإصدار", "Sürüm")} {entry.revision}
                  </a>
                  <time dateTime={entry.created_at}>
                    {date.format(new Date(entry.created_at))} · UTC
                  </time>
                  <span>
                    {entry.id === data.live.id
                      ? t("Published", "منشور", "Yayında")
                      : entry.status === "draft"
                        ? t("Draft", "مسودة", "Taslak")
                        : t("Archived", "مؤرشف", "Arşivlendi")}
                  </span>
                  {!dirty &&
                    entry.status === "archived" &&
                    operation("restore", entry.id)}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
