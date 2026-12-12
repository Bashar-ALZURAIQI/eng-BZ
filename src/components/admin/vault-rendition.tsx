"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

type Preset = "pdf-prepared-v1" | "pdf-unchanged-v1";

type Existing = {
  id: string;
  preset: Preset;
  status: string;
  validationState: string;
  filename: string | null;
};

type UploadState =
  | { readonly kind: "idle" }
  | { readonly kind: "busy"; readonly progress: number }
  | { readonly kind: "success" }
  | { readonly kind: "error"; readonly message: string };

function presetLabel(locale: Locale, preset: Preset) {
  return preset === "pdf-prepared-v1"
    ? phrase(
        locale,
        "Prepared or redacted copy",
        "نسخة مُعدّة أو منقّحة",
        "Hazırlanmış veya düzenlenmiş kopya",
      )
    : phrase(
        locale,
        "Unchanged copy",
        "نسخة دون تغيير",
        "Değiştirilmemiş kopya",
      );
}

const presets: Preset[] = ["pdf-prepared-v1", "pdf-unchanged-v1"];

export function VaultDocumentRendition({
  locale,
  sourceId,
  existing,
}: {
  locale: Locale;
  sourceId: string;
  existing: Existing[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const uploadId = useRef<string | null>(null);
  const available = presets.filter(
    (preset) => !existing.some((entry) => entry.preset === preset),
  );
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState<Preset>(available[0] ?? presets[0]);
  const [state, setState] = useState<UploadState>({ kind: "idle" });
  const help = useId();
  const busy = state.kind === "busy";

  function choose(next: File | null) {
    setFile(next);
    setState({ kind: "idle" });
    uploadId.current = next ? crypto.randomUUID() : null;
  }

  function send() {
    if (!file || busy) return;
    const key = uploadId.current ?? crypto.randomUUID();
    uploadId.current = key;
    const body = new FormData();
    body.append("file", file);
    body.append("kind", "document");
    body.append("mode", "rendition");
    body.append("source", sourceId);
    body.append("preset", preset);
    setState({ kind: "busy", progress: 0 });

    const request = new XMLHttpRequest();
    request.open("POST", "/api/owner/vault");
    request.setRequestHeader("x-vault-upload-id", key);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable)
        setState({
          kind: "busy",
          progress: Math.min(
            100,
            Math.round((event.loaded / event.total) * 100),
          ),
        });
    };
    request.onerror = () =>
      setState({
        kind: "error",
        message: phrase(
          locale,
          "The upload was interrupted. Retry keeps the same upload identity.",
          "توقف الرفع. إعادة المحاولة تحتفظ بمعرّف الرفع نفسه.",
          "Yükleme kesildi. Yeniden deneme aynı yükleme kimliğini korur.",
        ),
      });
    request.onload = () => {
      if (request.status === 201) {
        setState({ kind: "success" });
        setFile(null);
        uploadId.current = null;
        if (input.current) input.current.value = "";
        router.refresh();
        return;
      }
      setState({
        kind: "error",
        message:
          request.status === 507
            ? phrase(
                locale,
                "The private storage limit has been reached.",
                "بلغ التخزين الخاص الحد المسموح.",
                "Özel depolama sınırına ulaşıldı.",
              )
            : request.status === 403
              ? phrase(
                  locale,
                  "The upload was blocked. Confirm the owner session and maintenance state.",
                  "تم حظر الرفع. تحقق من جلسة المالك وحالة الصيانة.",
                  "Yükleme engellendi. Sahip oturumunu ve bakım durumunu doğrulayın.",
                )
              : request.status === 409
                ? phrase(
                    locale,
                    "A rendition already exists for this choice. Review it instead of uploading again.",
                    "توجد نسخة مشتقة لهذا الخيار. راجعها بدلًا من رفعها مجددًا.",
                    "Bu seçim için zaten bir türev var. Yeniden yüklemek yerine inceleyin.",
                  )
                : phrase(
                    locale,
                    "Only a PDF version 1.7 or 2.0 with a final EOF marker is accepted.",
                    "تُقبل فقط نسخة PDF 1.7 أو 2.0 مع علامة EOF نهائية.",
                    "Yalnızca son EOF işaretli PDF 1.7 veya 2.0 kabul edilir.",
                  ),
      });
    };
    request.send(body);
  }

  return (
    <section className="admin-card" aria-labelledby="vault-rendition-title">
      <h2 id="vault-rendition-title">
        {phrase(
          locale,
          "Prepared PDF rendition",
          "نسخة PDF مُعدّة",
          "Hazırlanmış PDF türevi",
        )}
      </h2>
      <p className="admin-note">
        {phrase(
          locale,
          "Upload a separate PDF copy for restricted sharing or public download. The original stays private and unchanged.",
          "ارفع نسخة PDF منفصلة للمشاركة المقيّدة أو التنزيل العام. يبقى الأصل خاصًا ودون تغيير.",
          "Kısıtlı paylaşım veya herkese açık indirme için ayrı bir PDF kopyası yükleyin. Orijinal özel ve değişmeden kalır.",
        )}
      </p>
      <p className="admin-note">
        {phrase(
          locale,
          "The system verifies the PDF signature, size and stored bytes. It does not verify redaction, metadata removal, encryption or malware. Review the prepared file yourself before approval.",
          "يتحقق النظام من توقيع PDF وحجمه والبايتات المخزنة. ولا يتحقق من التنقيح أو إزالة البيانات الوصفية أو التشفير أو البرمجيات الخبيثة. راجع الملف المُعدّ بنفسك قبل الاعتماد.",
          "Sistem PDF imzasını, boyutunu ve depolanan baytları doğrular. Düzenlemeyi, üst veri kaldırmayı, şifrelemeyi veya kötü amaçlı yazılımı doğrulamaz. Onaydan önce hazırlanan dosyayı kendiniz inceleyin.",
        )}
      </p>

      {existing.length > 0 && (
        <ul>
          {existing.map((entry) => (
            <li key={entry.id}>
              <a
                className="ui-link"
                href={`/${locale}/owner/admin/vault/${entry.id}`}
              >
                {presetLabel(locale, entry.preset)} ·{" "}
                {entry.status === "approved"
                  ? phrase(locale, "Approved", "معتمد", "Onaylandı")
                  : entry.validationState === "rejected"
                    ? phrase(locale, "Rejected", "مرفوض", "Reddedildi")
                    : phrase(
                        locale,
                        "Awaiting review",
                        "بانتظار المراجعة",
                        "İnceleme bekliyor",
                      )}
              </a>
            </li>
          ))}
        </ul>
      )}

      {available.length > 0 && (
        <>
          <label htmlFor="vault-rendition-file">
            {phrase(locale, "Choose a PDF", "اختر ملف PDF", "PDF seç")}
            <input
              id="vault-rendition-file"
              ref={input}
              type="file"
              accept=".pdf,application/pdf"
              disabled={busy}
              aria-describedby={help}
              onChange={(event) => choose(event.target.files?.[0] ?? null)}
            />
          </label>
          <div className="admin-field-grid">
            <label htmlFor="vault-rendition-preset">
              {phrase(locale, "Rendition type", "نوع النسخة", "Türev türü")}
              <select
                id="vault-rendition-preset"
                value={preset}
                disabled={busy}
                onChange={(event) => setPreset(event.target.value as Preset)}
              >
                {available.map((option) => (
                  <option key={option} value={option}>
                    {presetLabel(locale, option)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="ui-button"
              disabled={!file || busy}
              onClick={send}
            >
              {busy
                ? phrase(locale, "Uploading…", "جارٍ الرفع…", "Yükleniyor…")
                : state.kind === "error"
                  ? phrase(
                      locale,
                      "Retry upload",
                      "إعادة محاولة الرفع",
                      "Yüklemeyi yeniden dene",
                    )
                  : phrase(
                      locale,
                      "Upload rendition",
                      "رفع النسخة",
                      "Türevi yükle",
                    )}
            </button>
          </div>
          <p id={help} className="admin-note">
            {phrase(
              locale,
              "The rendition is stored as a private draft until you approve it.",
              "تُخزَّن النسخة كمسودة خاصة حتى تعتمدها.",
              "Türev, siz onaylayana kadar özel taslak olarak saklanır.",
            )}
          </p>
        </>
      )}

      {state.kind === "busy" && (
        <progress
          max={100}
          value={state.progress}
          aria-label={phrase(
            locale,
            "Upload progress",
            "تقدم الرفع",
            "Yükleme ilerlemesi",
          )}
        />
      )}
      <p
        role="status"
        aria-live="polite"
        className={state.kind === "error" ? "admin-feedback" : "admin-note"}
      >
        {state.kind === "success"
          ? phrase(
              locale,
              "Uploaded as a private draft. Review and approve it before sharing.",
              "تم الرفع كمسودة خاصة. راجعها واعتمدها قبل المشاركة.",
              "Özel taslak olarak yüklendi. Paylaşmadan önce inceleyip onaylayın.",
            )
          : state.kind === "error"
            ? state.message
            : state.kind === "busy"
              ? `${state.progress}%`
              : ""}
      </p>
    </section>
  );
}
