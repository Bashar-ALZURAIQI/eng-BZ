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

type UploadKind = "image" | "document" | "portrait";
type UploadRow = {
  readonly key: string;
  readonly file: File;
  readonly category: UploadKind;
  readonly state: UploadState;
};

const accept = ".png,.jpg,.jpeg,.webp,.pdf";
const maxBatch = 10;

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
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [selectionError, setSelectionError] = useState("");
  const [dragging, setDragging] = useState(false);
  const help = useId();
  function choose(files: File[]) {
    if (locked.current) return;
    if (files.length > (portrait ? 1 : maxBatch)) {
      setSelectionError(
        portrait
          ? phrase(
              locale,
              "Choose one portrait at a time.",
              "اختر صورة شخصية واحدة في كل مرة.",
              "Bir seferde bir portre seçin.",
            )
          : phrase(
              locale,
              "Choose at most 10 files at a time.",
              "اختر حتى 10 ملفات في الدفعة الواحدة.",
              "Bir seferde en fazla 10 dosya seçin.",
            ),
      );
      if (input.current) input.current.value = "";
      return;
    }
    setSelectionError("");
    setRows(
      files.map((file) => ({
        key: crypto.randomUUID(),
        file,
        category: portrait
          ? "portrait"
          : file.type === "application/pdf" || /\.pdf$/i.test(file.name)
            ? "document"
            : "image",
        state: { kind: "idle" },
      })),
    );
  }

  function dropped(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    choose(Array.from(event.dataTransfer.files));
  }

  function update(key: string, state: UploadState) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, state } : row)),
    );
  }

  function sendFile({ file, category, key }: UploadRow) {
    const body = new FormData();
    body.append("file", file);
    body.append("kind", category);
    update(key, { kind: "busy", progress: 0 });

    return new Promise<UploadState>((resolve) => {
      const request = new XMLHttpRequest();
      request.open("POST", "/api/owner/vault");
      request.setRequestHeader("x-vault-upload-id", key);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable)
          update(key, {
            kind: "busy",
            progress: Math.min(
              100,
              Math.round((event.loaded / event.total) * 100),
            ),
          });
      };
      request.onerror = () =>
        resolve({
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
          resolve({ kind: "success", id: payload.id });
          return;
        }
        const quota = request.status === 507;
        const blocked = request.status === 403;
        const conflict = request.status === 409;
        resolve({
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
    });
  }

  async function send(selected: UploadRow[]) {
    if (locked.current || selected.length === 0) return;
    locked.current = true;
    setBusy(true);
    let uploaded = false;
    try {
      for (const row of selected) {
        const result = await sendFile(row);
        update(row.key, result);
        uploaded ||= result.kind === "success";
      }
    } finally {
      locked.current = false;
      setBusy(false);
      if (input.current) input.current.value = "";
      if (uploaded) router.refresh();
    }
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
          {portrait
            ? phrase(locale, "Choose a file", "اختر ملفًا", "Dosya seç")
            : phrase(locale, "Choose files", "اختر الملفات", "Dosyaları seç")}
          <input
            ref={input}
            type="file"
            accept={portrait ? ".png,.jpg,.jpeg,.webp" : accept}
            multiple={!portrait}
            disabled={busy}
            aria-describedby={help}
            onChange={(event) => choose(Array.from(event.target.files ?? []))}
          />
        </label>
        <p>
          {portrait
            ? phrase(
                locale,
                "or drop a file here",
                "أو أفلت ملفًا هنا",
                "veya dosyayı buraya bırakın",
              )
            : phrase(
                locale,
                "or drop files here",
                "أو أفلت الملفات هنا",
                "veya dosyaları buraya bırakın",
              )}
        </p>
      </div>
      {selectionError && (
        <p role="alert" className="admin-feedback">
          {selectionError}
        </p>
      )}
      {rows.length > 0 && (
        <ul className="admin-activity vault-upload-queue">
          {rows.map(({ key, file, category, state }) => (
            <li key={key}>
              <strong>
                <bdi>{file.name}</bdi>
              </strong>
              {!portrait && (
                <label>
                  {phrase(locale, "Category", "الفئة", "Kategori")}
                  <select
                    value={category}
                    disabled={busy || state.kind !== "idle"}
                    onChange={(event) => {
                      const next = event.currentTarget.value as UploadKind;
                      setRows((current) =>
                        current.map((row) =>
                          row.key === key
                            ? {
                                ...row,
                                category: next,
                              }
                            : row,
                        ),
                      );
                    }}
                  >
                    <option value="image">
                      {phrase(locale, "Image", "صورة", "Görüntü")}
                    </option>
                    <option value="document">
                      {phrase(
                        locale,
                        "PDF document",
                        "مستند PDF",
                        "PDF belgesi",
                      )}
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
              {state.kind === "error" && (
                <div className="admin-inline">
                  <p role="status" className="admin-feedback">
                    {state.message}
                  </p>
                  <button
                    type="button"
                    className="ui-button"
                    disabled={busy}
                    onClick={() => void send([{ key, file, category, state }])}
                  >
                    {phrase(
                      locale,
                      "Retry upload",
                      "إعادة محاولة الرفع",
                      "Yüklemeyi yeniden dene",
                    )}
                  </button>
                </div>
              )}
              {state.kind === "success" && (
                <div>
                  <p role="status">
                    {phrase(
                      locale,
                      "Uploaded as a private draft. Review it before any use.",
                      "تم الرفع كمسودة خاصة. راجعها قبل أي استخدام.",
                      "Özel taslak olarak yüklendi. Kullanmadan önce inceleyin.",
                    )}
                  </p>
                  <a
                    className="ui-link"
                    href={adminHref(locale, "vault/" + state.id)}
                  >
                    {phrase(
                      locale,
                      "Review uploaded file in Vault",
                      "مراجعة الملف المرفوع في الخزنة",
                      "Yüklenen dosyayı kasada incele",
                    )}
                  </a>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="ui-button"
        disabled={busy || !rows.some(({ state }) => state.kind === "idle")}
        onClick={() =>
          void send(rows.filter(({ state }) => state.kind === "idle"))
        }
      >
        {busy
          ? phrase(locale, "Uploading…", "جارٍ الرفع…", "Yükleniyor…")
          : phrase(
              locale,
              "Upload privately",
              "رفع بشكل خاص",
              "Özel olarak yükle",
            )}
      </button>
      <p className="admin-note">
        {phrase(
          locale,
          "No malware scanner is connected. Type, signature and size checks are not malware verification.",
          "لا يوجد فاحص برمجيات خبيثة متصل. فحوص النوع والتوقيع والحجم ليست تحققًا من البرمجيات الخبيثة.",
          "Kötü amaçlı yazılım tarayıcısı bağlı değil. Tür, imza ve boyut kontrolleri kötü amaçlı yazılım doğrulaması değildir.",
        )}
      </p>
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
