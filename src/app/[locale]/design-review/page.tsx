import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { ConceptA } from "../../../components/design-review/concept-a";
import { ConceptB } from "../../../components/design-review/concept-b";
import { ConceptC } from "../../../components/design-review/concept-c";
import { TypographyReview } from "../../../components/design-review/typography-review";
import { ThemeSelect } from "../../../components/theme-select";
import { reviewCopy } from "../../../lib/design-review/copy";
import {
  resolveTypeface,
  typefacesFor,
  type Typeface,
} from "../../../lib/design-review/typography";
import { isLocale, locales, type Locale } from "../../../lib/locales";
import { messages } from "../../../lib/messages";
import { localeHref } from "../../../lib/site";
import "./review.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Phase 03.1 design review | eng.BZ",
  robots: { index: false, follow: false },
};

type ConceptId = "a" | "b" | "c";
type ViewId = "concepts" | "typography";

const conceptIds: readonly ConceptId[] = ["a", "b", "c"];

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function reviewHref(
  locale: Locale,
  {
    concept,
    view,
    typeface,
  }: { concept: ConceptId; view: ViewId; typeface?: Typeface },
) {
  const params = new URLSearchParams();
  if (view === "typography") {
    params.set("view", "typography");
  } else {
    params.set("concept", concept);
    if (typeface) params.set("type", typeface.id);
  }
  return `/${locale}/design-review?${params.toString()}`;
}

export default async function DesignReview({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const query = await searchParams;
  const view: ViewId =
    first(query.view) === "typography" ? "typography" : "concepts";
  const concept = conceptIds.find((id) => id === first(query.concept)) ?? "a";
  const typeface = resolveTypeface(locale, first(query.type));
  const review = reviewCopy[locale];
  const labels = messages[locale];
  const available = typefacesFor(locale);
  const conceptInfo = review.concepts[concept];
  const fontStack = typeface.family;

  const conceptLinks = conceptIds.map((id) => ({
    id,
    href: reviewHref(locale, { concept: id, view: "concepts", typeface }),
    info: review.concepts[id],
  }));

  const languageLinks = Object.entries(locales).map(([code, { label }]) => ({
    code,
    label,
    href:
      view === "typography"
        ? `/${code}/design-review?view=typography`
        : `/${code}/design-review?concept=${concept}`,
  }));

  return (
    <div
      className="dr-root"
      data-review-view={view}
      data-review-type={typeface.id}
      style={{ "--review-font": fontStack } as CSSProperties}
    >
      <div className="dr-bar">
        <div className="dr-bar-top">
          <div className="dr-bar-brand">
            <span className="dr-bar-wordmark" dir="ltr">
              eng.BZ
            </span>
            <span className="dr-bar-title">{review.title}</span>
            <span className="dr-bar-badge">{review.badge}</span>
          </div>
          <nav className="dr-view-tabs" aria-label={review.typographyLabel}>
            <a
              href={reviewHref(locale, {
                concept,
                view: "concepts",
                typeface,
              })}
              aria-current={view === "concepts" ? "page" : undefined}
            >
              {review.viewConcepts}
            </a>
            <a
              href={`/${locale}/design-review?view=typography`}
              aria-current={view === "typography" ? "page" : undefined}
            >
              {review.viewTypography}
            </a>
          </nav>
          <a className="dr-public" href={localeHref(locale, "")}>
            {review.publicSite}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="dr-bar-bottom">
          {view === "concepts" ? (
            <nav className="dr-concept-tabs" aria-label={review.conceptLabel}>
              {conceptLinks.map(({ id, href, info }) => (
                <a
                  key={id}
                  href={href}
                  aria-current={id === concept ? "page" : undefined}
                >
                  <span className="dr-concept-letter">{info.short}</span>
                  <span className="dr-concept-text">
                    <strong>{info.name}</strong>
                    <small>{info.tagline}</small>
                  </span>
                </a>
              ))}
            </nav>
          ) : (
            <p className="dr-type-view-label">{review.specimen.title}</p>
          )}
          <div className="dr-bar-controls">
            <div className="dr-locale-switch" aria-label={review.languageLabel}>
              {languageLinks.map(({ code, label, href }) => (
                <a
                  key={code}
                  href={href}
                  hrefLang={code}
                  aria-current={code === locale ? "page" : undefined}
                  title={label}
                >
                  {code.toUpperCase()}
                </a>
              ))}
            </div>
            <ThemeSelect label={review.themeLabel} options={labels.themes} />
            {view === "concepts" ? (
              <details className="dr-type-menu">
                <summary>
                  <span>{review.typefaceLabel}</span>
                  <strong>{typeface.name}</strong>
                </summary>
                <ul>
                  {available.map((face) => (
                    <li key={face.id}>
                      <a
                        href={reviewHref(locale, {
                          concept,
                          view: "concepts",
                          typeface: face,
                        })}
                        aria-current={
                          face.id === typeface.id ? "page" : undefined
                        }
                      >
                        {face.name}
                        {face.current ? (
                          <span> · {review.specimen.current}</span>
                        ) : null}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </div>
      </div>

      <p className="dr-notice">
        <span>{review.synthetic}</span>
        {review.notice}
      </p>

      <div className="dr-stage">
        {view === "typography" ? (
          <TypographyReview locale={locale} />
        ) : concept === "a" ? (
          <ConceptA locale={locale} concept={concept} />
        ) : concept === "b" ? (
          <ConceptB locale={locale} concept={concept} />
        ) : (
          <ConceptC locale={locale} concept={concept} />
        )}
      </div>
      {view === "concepts" ? (
        <p className="dr-concept-caption">
          <strong>{conceptInfo.name}</strong> — {conceptInfo.description}
        </p>
      ) : null}
    </div>
  );
}
