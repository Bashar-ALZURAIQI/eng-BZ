"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type DragEvent } from "react";
import { adminHref, phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";

type UploadState =
  | { readonly kind: "idle" }
  | { readonly kind: "busy"; readonly progress: number }
  | { readonly kind: "success"; readonly id: string }
  | { readonly kind: "error"; readonly message: string };

const accept = ".png,.jpg,.jpeg,.webp,.pdf";

function issueMessage(locale: Locale, issue: string | null) {
  if (issue === "size")
    return phrase(
      locale,
      "The file exceeds the allowed size for its format.",
      "يتجاوز الملف الحجم المسموح لهذه الصيغة.",
      "Dosya bu biçim için izin verilen boyutu aşıyor.",
    );
  if (issue === "signature")
    return phrase(
      locale,
      "The file signature does not match its extension.",
      "توقيع الملف لا يطابق امتداده.",
      "Dosya imzası uzantısıyla eşleşmiyor.",
    );
  if (issue === "dimensions")
    return phrase(
      locale,
      "Image dimensions are outside the supported range.",
      "أبعاد الصورة خارج النطاق المدعوم.",
      "Görüntü boyutları desteklenen aralığın dışında.",
    );
  if (issue === "name")
    return phrase(
      locale,
      "Use a file name between 1 and 255 characters without slashes.",
      "استخدم اسم ملف بين 1 و255 حرفًا دون شرطات مائلة.",
      "1–255 karakter arasında, eğik çizgi içermeyen bir dosya adı kullanın.",
    );
  return phrase(
    locale,
    "Only PNG, JPEG, WebP images and PDF documents are accepted.",
    "تُقبل صور PNG وJPEG وWebP ومستندات PDF فقط.",
    "Yalnızca PNG, JPEG, WebP görüntüleri ve PDF belgeleri kabul edilir.",
  );
}

export function VaultUploader({
  locale,
  portrait = false,
}: {
  locale: Locale;
  portrait?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const uploadId = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"image" | "document" | "portrait">(
    portrait ? "portrait" : "image",
  );
  const [state, setState] = useState<UploadState>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const help = useId();
  const busy = state.kind === "busy";

  function choose(next: File | null) {
    setFile(next);
    setState({ kind: "idle" });
    uploadId.current = next ? crypto.randomUUID() : null;
    if (next && !portrait)
      setKind(next.type === "application/pdf" ? "document" : "image");
  }

  function dropped(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    choose(event.dataTransfer.files[0] ?? null);
  }

  function send() {
    if (!file || busy) return;
    const key = uploadId.current ?? crypto.randomUUID();
    uploadId.current = key;
    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);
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
      let payload: { state?: string; issue?: string; id?: string } = {};
      try {
        payload = JSON.parse(request.responseText);
      } catch {
        payload = {};
      }
      if (
        request.status === 201 &&
        payload.state === "uploaded" &&
        typeof payload.id === "string" &&
        /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(payload.id)
      ) {
        setState({ kind: "success", id: payload.id });
        setFile(null);
        uploadId.current = null;
        if (input.current) input.current.value = "";
        router.refresh();
        return;
      }
      const quota = request.status === 507;
      const blocked = request.status === 403;
      const conflict = request.status === 409;
      setState({
        kind: "error",
        message: quota
          ? phrase(
              locale,
              "The private storage limit has been reached. Check storage usage before retrying.",
              "بلغ التخزين الخاص الحد المسموح. راجع استخدام التخزين قبل إعادة المحاولة.",
              "Özel depolama sınırına ulaşıldı. Yeniden denemeden önce depolama kullanımını kontrol edin.",
            )
          : blocked
            ? phrase(
                locale,
                "The upload was blocked. Confirm the owner session and maintenance state.",
                "تم حظر الرفع. تحقق من جلسة المالك وحالة الصيانة.",
                "Yükleme engellendi. Sahip oturumunu ve bakım durumunu doğrulayın.",
              )
            : conflict
              ? phrase(
                  locale,
                  "This upload identity conflicts with another file. Choose the file again.",
                  "معرّف الرفع يتعارض مع ملف آخر. اختر الملف مجددًا.",
                  "Bu yükleme kimliği başka bir dosyayla çakışıyor. Dosyayı yeniden seçin.",
                )
              : request.status === 413 ||
                  request.status === 415 ||
                  request.status === 422
                ? issueMessage(locale, payload.issue ?? null)
                : phrase(
                    locale,
                    "The upload is temporarily unavailable. Retry when the service responds.",
                    "الرفع غير متاح مؤقتًا. أعد المحاولة عندما تستجيب الخدمة.",
                    "Yükleme geçici olarak kullanılamıyor. Hizmet yanıt verdiğinde yeniden deneyin.",
                  ),
      });
    };
    request.send(body);
  }

  return (
    <section
      className="admin-card vault-uploader"
      aria-labelledby="vault-upload-title"
    >
      <h2 id="vault-upload-title">
        {portrait
          ? phrase(
              locale,
              "Upload a new portrait",
              "رفع صورة شخصية جديدة",
              "Yeni portre yükle",
            )
          : phrase(
              locale,
              "Upload a private file",
              "رفع ملف خاص",
              "Özel dosya yükle",
            )}
      </h2>
      <p className="admin-note" id={help}>
        {portrait
          ? phrase(
              locale,
              "Choose a PNG, JPEG or WebP up to 15 MB. Review the private original in Vault to prepare a derivative.",
              "اختر PNG أو JPEG أو WebP حتى 15 ميغابايت. راجع الأصل الخاص في الخزنة لإعداد نسخة مشتقة.",
              "En fazla 15 MB PNG, JPEG veya WebP seçin. Türev hazırlamak için özel aslı kasada inceleyin.",
            )
          : phrase(
              locale,
              "Images up to 15 MB and PDFs up to 20 MB. Files stay private originals until you review them.",
              "صور حتى 15 ميغابايت ومستندات PDF حتى 20 ميغابايت. تبقى الملفات أصولًا خاصة حتى تراجعها.",
              "15 MB'a kadar görüntüler ve 20 MB'a kadar PDF'ler. Dosyalar siz inceleyene kadar özel orijinal olarak kalır.",
            )}
      </p>
      <div
        className="vault-drop"
        data-dragging={dragging ? "true" : undefined}
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={dropped}
      >
        <label>
          {phrase(locale, "Choose a file", "اختر ملفًا", "Dosya seç")}
          <input
            ref={input}
            type="file"
            accept={portrait ? ".png,.jpg,.jpeg,.webp" : accept}
            disabled={busy}
            aria-describedby={help}
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
          />
        </label>
        <p>
          {phrase(
            locale,
            "or drop a file here",
            "أو أفلت ملفًا هنا",
            "veya dosyayı buraya bırakın",
          )}
        </p>
        {file && (
          <p>
            <bdi>{file.name}</bdi>{" "}
            <small>
              {new Intl.NumberFormat(locale, {
                style: "unit",
                unit: "megabyte",
                maximumFractionDigits: 1,
              }).format(file.size / 1024 / 1024)}
            </small>
          </p>
        )}
      </div>
      <div className="admin-field-grid">
        {!portrait && (
          <label>
            {phrase(locale, "Category", "الفئة", "Kategori")}
            <select
              value={kind}
              disabled={busy || !file}
              onChange={(event) => setKind(event.target.value as typeof kind)}
            >
              <option value="image">
                {phrase(locale, "Image", "صورة", "Görüntü")}
              </option>
              <option value="document">
                {phrase(locale, "PDF document", "مستند PDF", "PDF belgesi")}
              </option>
              <option value="portrait">
                {phrase(
                  locale,
                  "Portrait source",
                  "مصدر الصورة الشخصية",
                  "Portre kaynağı",
                )}
              </option>
            </select>
          </label>
        )}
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
                  "Upload privately",
                  "رفع بشكل خاص",
                  "Özel olarak yükle",
                )}
        </button>
      </div>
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
              "Uploaded as a private draft. Review it before any use.",
              "تم الرفع كمسودة خاصة. راجعها قبل أي استخدام.",
              "Özel taslak olarak yüklendi. Kullanmadan önce inceleyin.",
            )
          : state.kind === "error"
            ? state.message
            : state.kind === "busy"
              ? `${state.progress}%`
              : phrase(
                  locale,
                  "No malware scanner is connected. Type, signature and size checks are not malware verification.",
                  "لا يوجد فاحص برمجيات خبيثة متصل. فحوص النوع والتوقيع والحجم ليست تحققًا من البرمجيات الخبيثة.",
                  "Kötü amaçlı yazılım tarayıcısı bağlı değil. Tür, imza ve boyut kontrolleri kötü amaçlı yazılım doğrulaması değildir.",
                )}
      </p>
      {state.kind === "success" && (
        <a className="ui-link" href={adminHref(locale, `vault/${state.id}`)}>
          {phrase(
            locale,
            "Review uploaded file in Vault",
            "مراجعة الملف المرفوع في الخزنة",
            "Yüklenen dosyayı kasada incele",
          )}
        </a>
      )}
      {!portrait && (
        <p className="admin-note">
          {phrase(
            locale,
            "PDF preview stays disabled. PDFs can only be downloaded after an explicit owner action.",
            "معاينة PDF معطّلة. لا يمكن تنزيل PDF إلا بعد إجراء صريح من المالك.",
            "PDF önizlemesi kapalı. PDF'ler yalnızca sahibin açık işlemiyle indirilebilir.",
          )}
        </p>
      )}
    </section>
  );
}
