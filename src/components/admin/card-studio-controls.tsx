"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { CardShare } from "../public/card-share";
import { phrase } from "../../lib/admin/labels";
import { cardFields } from "../../lib/content/business-card";
import { locales, type Locale } from "../../lib/locales";

type Field = (typeof cardFields)[number];
export function CardVisibility({
  labels,
  locale,
  order,
}: {
  labels: Record<Field, string>;
  locale: Locale;
  order: readonly Field[];
}) {
  const [rows, setRows] = useState([
    ...order,
    ...cardFields.filter((field) => !order.includes(field)),
  ]);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);

  function move(field: Field, index: number, source: HTMLElement) {
    setRows((previous) => {
      const next = previous.filter((entry) => entry !== field);
      next.splice(index, 0, field);
      return next;
    });
    requestAnimationFrame(() =>
      source.dispatchEvent(new Event("input", { bubbles: true })),
    );
  }

  return (
    <fieldset className="card-visibility">
      <legend>
        {t(
          "Visible fields and order",
          "الحقول الظاهرة وترتيبها",
          "Görünür alanlar ve sıralama",
        )}
      </legend>
      {rows.map((field, index) => (
        <div
          key={field}
          className="card-visibility-row"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData(
              "application/x-eng-bz-card-field",
              field,
            );
            event.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(event) => {
            if (
              event.dataTransfer.types.includes(
                "application/x-eng-bz-card-field",
              )
            )
              event.preventDefault();
          }}
          onDrop={(event) => {
            const from = cardFields.find(
              (entry) =>
                entry ===
                event.dataTransfer.getData("application/x-eng-bz-card-field"),
            );
            if (from) {
              event.preventDefault();
              move(from, index, event.currentTarget);
            }
          }}
        >
          <label>
            <input
              type="checkbox"
              name={`show-${field}`}
              defaultChecked={order.includes(field)}
            />
            {labels[field]}
          </label>
          <button
            type="button"
            className="ui-button ui-button--outline"
            disabled={index === 0}
            aria-label={
              t("Move up", "نقل لأعلى", "Yukarı taşı") + " · " + labels[field]
            }
            onClick={(event) => move(field, index - 1, event.currentTarget)}
          >
            ↑
          </button>
          <button
            type="button"
            className="ui-button ui-button--outline"
            disabled={index === rows.length - 1}
            aria-label={
              t("Move down", "نقل لأسفل", "Aşağı taşı") + " · " + labels[field]
            }
            onClick={(event) => move(field, index + 1, event.currentTarget)}
          >
            ↓
          </button>
          <input
            type="number"
            key={index}
            name={`order-${field}`}
            min={1}
            max={rows.length}
            defaultValue={index + 1}
            aria-label={
              t("Position", "الترتيب", "Sıra") + " · " + labels[field]
            }
            onBlur={(event) => {
              const position = event.currentTarget.valueAsNumber;
              if (
                Number.isInteger(position) &&
                position >= 1 &&
                position <= rows.length &&
                position !== index + 1
              )
                move(field, position - 1, event.currentTarget);
              else if (!event.currentTarget.value)
                event.currentTarget.value = String(index + 1);
            }}
          />
        </div>
      ))}
    </fieldset>
  );
}

export function CardDownloads({
  locale,
  links,
}: {
  locale: Locale;
  links: Partial<Record<Locale, string>>;
}) {
  const [language, setLanguage] = useState<Locale>(
    links[locale]
      ? locale
      : ((Object.keys(links)[0] as Locale | undefined) ?? locale),
  );
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const link = links[language];
  const qr = `/api/card/${language}/qr`;
  async function png(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "busy") return;
    setState("busy");
    try {
      const image = new window.Image();
      image.src = qr;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, 0, 0, 720, 720);
      const download = document.createElement("a");
      download.href = canvas.toDataURL("image/png");
      download.download = `card-${language}-qr.png`;
      download.click();
      setState("idle");
    } catch {
      setState("error");
    }
  }
  return (
    <>
      <h2>
        {t(
          "Sharing and downloads",
          "المشاركة والتنزيلات",
          "Paylaşım ve indirmeler",
        )}
      </h2>
      {!link ? (
        <p>
          {t(
            "Publish an eligible card to enable public sharing and downloads.",
            "انشر بطاقة مؤهلة لإتاحة المشاركة العامة والتنزيلات.",
            "Herkese açık paylaşım ve indirme için uygun bir kart yayımlayın.",
          )}
        </p>
      ) : (
        <div className="card-downloads">
          <Image
            src={qr}
            alt={t(
              "QR code for the published card",
              "رمز QR للبطاقة المنشورة",
              "Yayımlanan kartın QR kodu",
            )}
            width={180}
            height={180}
            unoptimized
          />
          <div>
            <label>
              {t(
                "Public link language",
                "لغة الرابط العام",
                "Herkese açık bağlantı dili",
              )}
              <select
                value={language}
                onChange={(event) => {
                  setLanguage(event.currentTarget.value as Locale);
                  setState("idle");
                }}
              >
                {(Object.keys(links) as Locale[]).map((lang) => (
                  <option key={lang} value={lang}>
                    {locales[lang].label}
                  </option>
                ))}
              </select>
            </label>
            <a className="ui-link" href={link} target="_blank" rel="noreferrer">
              {t(
                "Open published card",
                "فتح البطاقة المنشورة",
                "Yayımlanan kartı aç",
              )}
            </a>
            <CardShare key={language} locale={locale} url={link} />
            <div className="studio-actions">
              <a
                className="ui-button ui-button--outline"
                href={qr}
                download={`card-${language}-qr.svg`}
              >
                {t("Download QR SVG", "تنزيل QR بصيغة SVG", "QR SVG indir")}
              </a>
              <form onSubmit={png}>
                <button
                  className="ui-button ui-button--outline"
                  disabled={state === "busy"}
                >
                  {t("Download QR PNG", "تنزيل QR بصيغة PNG", "QR PNG indir")}
                </button>
              </form>
              <a
                className="ui-button ui-button--outline"
                href={`/api/card/${language}/vcard`}
                download
              >
                {t(
                  "Download vCard (.vcf)",
                  "تنزيل vCard ‏(.vcf)",
                  "vCard (.vcf) indir",
                )}
              </a>
            </div>
            <p>
              {t(
                "SVG scales for print. PNG is an image for sharing. A vCard imports the published contact details into an address book.",
                "تصلح SVG للطباعة بأحجام مختلفة. PNG صورة للمشاركة. يستورد vCard بيانات الاتصال المنشورة إلى دفتر العناوين.",
                "SVG baskıda ölçeklenir. PNG paylaşılabilir bir görseldir. vCard yayımlanan iletişim bilgilerini adres defterine aktarır.",
              )}
            </p>
            {state === "error" && (
              <p role="alert">
                {t(
                  "PNG generation failed. Try downloading SVG.",
                  "تعذّر إنشاء PNG. جرّب تنزيل SVG.",
                  "PNG oluşturulamadı. SVG indirmeyi deneyin.",
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function CardPortrait({
  locale,
  src,
  alt,
}: {
  locale: Locale;
  src: string | null;
  alt: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  return (
    <div>
      <p role="status">
        {!src || failed
          ? t(
              "No approved photograph available for the card.",
              "لا تتوفر صورة معتمدة للبطاقة.",
              "Kart için onaylı fotoğraf yok.",
            )
          : loaded
            ? t(
                "Approved photograph available.",
                "الصورة المعتمدة متاحة.",
                "Onaylı fotoğraf kullanılabilir.",
              )
            : t(
                "Checking photograph…",
                "جارٍ التحقق من الصورة…",
                "Fotoğraf denetleniyor…",
              )}
      </p>
      {src && !failed && (
        <Image
          className="card-studio-portrait"
          src={src}
          alt={alt}
          width={160}
          height={160}
          unoptimized
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export function ReuseCardRevision({
  locale,
  href,
}: {
  locale: Locale;
  href: string;
}) {
  return (
    <a
      href={href}
      className="ui-link"
      onClick={(event) => {
        if (
          !window.confirm(
            phrase(
              locale,
              "Load this revision into the editor? Save it to create a new draft.",
              "هل تريد تحميل هذا الإصدار في المحرر؟ احفظه لإنشاء مسودة جديدة.",
              "Bu sürüm düzenleyiciye yüklensin mi? Yeni taslak için kaydedin.",
            ),
          )
        )
          event.preventDefault();
      }}
    >
      {phrase(
        locale,
        "Reuse as a new draft",
        "إعادة الاستخدام كمسودة جديدة",
        "Yeni taslak olarak kullan",
      )}
    </a>
  );
}
