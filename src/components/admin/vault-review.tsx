"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useActionState } from "react";
import { AdminFeedback } from "./form";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { reviewVaultAsset } from "../../lib/vault/actions";

type Mode = "approve" | "reject" | null;

export function VaultReview({
  locale,
  id,
  expected,
  current,
}: {
  locale: Locale;
  id: string;
  expected: string;
  current: { status: string; validationState: string };
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [result, run, pending] = useActionState(
    reviewVaultAsset.bind(null, locale),
    {},
  );

  useEffect(() => {
    if (mode && dialog.current && !dialog.current.open)
      dialog.current.showModal();
  }, [mode]);

  useEffect(() => {
    if (result.state === "saved") {
      dialog.current?.close();
      router.refresh();
    }
  }, [result, router]);

  const title =
    mode === "reject"
      ? phrase(
          locale,
          "Reject this file?",
          "رفض هذا الملف؟",
          "Bu dosya reddedilsin mi?",
        )
      : phrase(
          locale,
          "Approve this file?",
          "اعتماد هذا الملف؟",
          "Bu dosya onaylansın mı?",
        );

  return (
    <div className="vault-review">
      <div className="admin-inline">
        <button
          type="button"
          className="ui-button"
          onClick={() => setMode("approve")}
          disabled={
            current.validationState !== "validated" ||
            current.status === "approved"
          }
        >
          {phrase(locale, "Approve", "اعتماد", "Onayla")}
        </button>
        <button
          type="button"
          className="ui-button ui-button--outline"
          onClick={() => setMode("reject")}
          disabled={
            current.validationState === "rejected" && current.status === "draft"
          }
        >
          {phrase(locale, "Reject", "رفض", "Reddet")}
        </button>
      </div>
      <AdminFeedback locale={locale} result={result} />
      <dialog
        ref={dialog}
        className="vault-dialog"
        aria-labelledby="vault-review-title"
        onClose={() => {
          if (!pending) setMode(null);
        }}
      >
        <h2 id="vault-review-title">{title}</h2>
        <p>
          {mode === "reject"
            ? phrase(
                locale,
                "The file returns to draft and stays private. No published content is deleted.",
                "يعود الملف إلى المسودة ويبقى خاصًا. لا يُحذف أي محتوى منشور.",
                "Dosya taslağa döner ve özel kalır. Yayınlanmış içerik silinmez.",
              )
            : phrase(
                locale,
                "Approval records review only. The file stays private and is not published.",
                "يسجل الاعتماد المراجعة فقط. يبقى الملف خاصًا ولا يُنشر.",
                "Onay yalnızca incelemeyi kaydeder. Dosya özel kalır ve yayınlanmaz.",
              )}
        </p>
        <div className="admin-inline">
          <form action={run}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="expected" value={expected} />
            <input type="hidden" name="decision" value={mode ?? "approve"} />
            <button className="ui-button" disabled={pending}>
              {mode === "reject"
                ? phrase(
                    locale,
                    "Confirm rejection",
                    "تأكيد الرفض",
                    "Reddi onayla",
                  )
                : phrase(
                    locale,
                    "Confirm approval",
                    "تأكيد الاعتماد",
                    "Onayı doğrula",
                  )}
            </button>
          </form>
          <button
            type="button"
            className="ui-button ui-button--outline"
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            {phrase(locale, "Cancel", "إلغاء", "İptal")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
