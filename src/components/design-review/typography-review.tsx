import { reviewCopy } from "../../lib/design-review/copy";
import { typefaces, type Typeface } from "../../lib/design-review/typography";
import type { Locale } from "../../lib/locales";

function Meta({ face, locale }: { face: Typeface; locale: Locale }) {
  const review = reviewCopy[locale];
  const specimen = review.specimen;
  return (
    <dl className="dr-type-meta">
      <div>
        <dt>{review.typefaceLabel}</dt>
        <dd>{face.name}</dd>
      </div>
      <div>
        <dt>{specimen.weightsLabel}</dt>
        <dd>
          {face.weights === "variable"
            ? specimen.weights
            : specimen.staticWeights}
        </dd>
      </div>
      <div>
        <dt>{specimen.licenseLabel}</dt>
        <dd>{specimen.license}</dd>
      </div>
      <div>
        <dt>{specimen.coverageLabel}</dt>
        <dd>
          {face.script === "arabic"
            ? specimen.arabicCoverage
            : specimen.coverage}
        </dd>
      </div>
    </dl>
  );
}

function LatinCard({ face, locale }: { face: Typeface; locale: Locale }) {
  const review = reviewCopy[locale];
  const specimen = review.specimen;
  return (
    <article
      className="dr-type-card"
      style={{ fontFamily: face.family }}
      data-typeface={face.id}
    >
      <div className="dr-type-card-head">
        <h3>{face.name}</h3>
        <span>{face.current ? specimen.current : specimen.candidate}</span>
      </div>
      <p className="dr-type-note">{face.note[locale]}</p>
      <div className="dr-type-specimen" lang="en" dir="ltr">
        <p className="dr-type-heading">{specimen.headingSample}</p>
        <p className="dr-type-role">{specimen.roleSample}</p>
        <p className="dr-type-paragraph">{specimen.paragraphSample}</p>
        <p className="dr-type-turkish" lang="tr">
          {specimen.turkishSample}
        </p>
      </div>
      <Meta face={face} locale={locale} />
    </article>
  );
}

function ArabicCard({ face, locale }: { face: Typeface; locale: Locale }) {
  const review = reviewCopy[locale];
  const specimen = review.specimen;
  return (
    <article
      className="dr-type-card dr-type-card--arabic"
      style={{ fontFamily: face.family }}
      data-typeface={face.id}
    >
      <div className="dr-type-card-head">
        <h3>{face.name}</h3>
        <span>{face.current ? specimen.current : specimen.candidate}</span>
      </div>
      <p className="dr-type-note">{face.note[locale]}</p>
      <div className="dr-type-specimen" lang="ar" dir="rtl">
        <p className="dr-type-heading">{specimen.arabicHeading}</p>
        <p className="dr-type-role">{specimen.arabicRole}</p>
        <p className="dr-type-paragraph">{specimen.arabicParagraph}</p>
      </div>
      <Meta face={face} locale={locale} />
    </article>
  );
}

export function TypographyReview({ locale }: { locale: Locale }) {
  const review = reviewCopy[locale];
  const specimen = review.specimen;
  const latin = typefaces.filter(({ script }) => script === "latin");
  const arabic = typefaces.filter(({ script }) => script === "arabic");
  return (
    <div className="dr-type">
      <header className="dr-type-intro">
        <p className="dr-type-badge">{review.badge}</p>
        <h1>{specimen.title}</h1>
        <p>{specimen.lead}</p>
      </header>

      <section className="dr-type-section" aria-labelledby="dr-type-latin">
        <div className="dr-type-section-head">
          <h2 id="dr-type-latin">{specimen.latin}</h2>
          <span aria-hidden="true">Aa</span>
        </div>
        <div className="dr-type-grid">
          {latin.map((face) => (
            <LatinCard key={face.id} face={face} locale={locale} />
          ))}
        </div>
      </section>

      <section className="dr-type-section" aria-labelledby="dr-type-arabic">
        <div className="dr-type-section-head">
          <h2 id="dr-type-arabic">{specimen.arabic}</h2>
          <span aria-hidden="true">أب</span>
        </div>
        <div className="dr-type-grid">
          {arabic.map((face) => (
            <ArabicCard key={face.id} face={face} locale={locale} />
          ))}
        </div>
      </section>

      <aside className="dr-type-notes" aria-labelledby="dr-type-notes-title">
        <h2 id="dr-type-notes-title">{specimen.notesTitle}</h2>
        <ul>
          {specimen.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p>{specimen.source}</p>
      </aside>
    </div>
  );
}
