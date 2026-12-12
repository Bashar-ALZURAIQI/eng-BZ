"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "../lib/locales";

const copy = {
  en: {
    view: "View image",
    download: "Download file",
    failed: "This link is unavailable for the requested action.",
    image: "Shared image",
  },
  ar: {
    view: "عرض الصورة",
    download: "تنزيل الملف",
    failed: "هذا الرابط غير متاح للإجراء المطلوب.",
    image: "الصورة المشتركة",
  },
  tr: {
    view: "Görseli görüntüle",
    download: "Dosyayı indir",
    failed: "Bu bağlantı istenen işlem için kullanılamıyor.",
    image: "Paylaşılan görsel",
  },
};

export function SharedMedia({ locale }: { locale: Locale }) {
  const token = useRef("");
  const currentImage = useRef("");
  const [image, setImage] = useState("");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const labels = copy[locale];
  useEffect(() => {
    if (location.hash) {
      token.current = location.hash.slice(1);
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    }
    return () => {
      if (currentImage.current) URL.revokeObjectURL(currentImage.current);
    };
  }, []);

  async function open(access: "view" | "download") {
    if (!token.current) {
      setFailed(true);
      return;
    }
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/api/shared-media", {
        method: "POST",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.current, access }),
      });
      if (!response.ok) {
        setFailed(true);
        return;
      }
      const file = await response.blob();
      const url = URL.createObjectURL(file);
      if (access === "view") {
        if (currentImage.current) URL.revokeObjectURL(currentImage.current);
        currentImage.current = url;
        setImage(url);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download =
          file.type === "application/pdf" ? "shared.pdf" : "shared.webp";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-actions">
        <button
          className="ui-button"
          type="button"
          disabled={pending}
          onClick={() => void open("view")}
        >
          {labels.view}
        </button>
        <button
          className="ui-button ui-button--outline"
          type="button"
          disabled={pending}
          onClick={() => void open("download")}
        >
          {labels.download}
        </button>
      </div>
      {failed && <p role="status">{labels.failed}</p>}
      {/* The preview is a browser-local object URL. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={image} alt={labels.image} />}
    </>
  );
}
