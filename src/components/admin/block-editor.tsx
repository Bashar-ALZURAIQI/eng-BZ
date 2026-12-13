"use client";

import { Fragment, useRef, useState } from "react";
import { phrase } from "../../lib/admin/labels";
import type { AdminReferences } from "../../lib/admin/editorial";
import type { Locale } from "../../lib/locales";
import type { InlineContent, RichBlock } from "../../lib/content/rich";
import { AdminIcon } from "./admin-icon";

const blockTypes = [
  ["heading", "Heading", "عنوان", "Başlık"],
  [
    "paragraph",
    "Paragraph or links",
    "فقرة أو روابط",
    "Paragraf veya bağlantılar",
  ],
  ["list", "List", "قائمة", "Liste"],
  ["quote", "Quotation", "اقتباس", "Alıntı"],
  ["code", "Code block", "مقطع شيفرة", "Kod bloğu"],
  ["table", "Table", "جدول", "Tablo"],
  ["image", "Approved image", "صورة معتمدة", "Onaylı görsel"],
] as const;

function emptyBlock(type: RichBlock["type"]): RichBlock {
  switch (type) {
    case "heading":
      return { type, level: 3, text: "" };
    case "paragraph":
    case "quote":
      return { type, content: [""] };
    case "list":
      return { type, ordered: false, items: [[""]] };
    case "code":
      return { type, code: "" };
    case "table":
      return { type, caption: "", headers: [""], rows: [[""]] };
    case "image":
      return { type, assetId: "", alt: "" };
  }
}

function InlineEditor({
  locale,
  value,
  change,
}: {
  locale: Locale;
  value: InlineContent;
  change: (value: InlineContent) => void;
}) {
  return (
    <div className="admin-form">
      {value.map((part, index) => (
        <div key={index} className="admin-inline">
          <label>
            {phrase(locale, "Text", "النص", "Metin")}{" "}
            <input
              value={typeof part === "string" ? part : part.text}
              onChange={(event) =>
                change(
                  value.map((old, i) =>
                    i === index
                      ? typeof old === "string"
                        ? event.target.value
                        : { ...old, text: event.target.value }
                      : old,
                  ),
                )
              }
            />
          </label>
          {typeof part !== "string" && (
            <label>
              {phrase(locale, "Link", "الرابط", "Bağlantı")}{" "}
              <input
                dir="ltr"
                value={part.href}
                onChange={(event) =>
                  change(
                    value.map((old, i) =>
                      i === index && typeof old !== "string"
                        ? { ...old, href: event.target.value }
                        : old,
                    ),
                  )
                }
              />
            </label>
          )}
          <button
            type="button"
            className="ui-button ui-button--outline"
            onClick={() => change(value.filter((_, i) => i !== index))}
          >
            {phrase(locale, "Remove", "إزالة", "Kaldır")}
          </button>
        </div>
      ))}
      <div className="admin-inline">
        <button
          type="button"
          className="ui-button ui-button--outline"
          onClick={() => change([...value, ""])}
        >
          {phrase(locale, "Add text", "إضافة نص", "Metin ekle")}
        </button>
        <button
          type="button"
          className="ui-button ui-button--outline"
          onClick={() => change([...value, { text: "", href: "" }])}
        >
          {phrase(locale, "Add link", "إضافة رابط", "Bağlantı ekle")}
        </button>
      </div>
    </div>
  );
}

export function BlockEditor({
  locale,
  blocks,
  media,
  change,
}: {
  locale: Locale;
  blocks: readonly RichBlock[];
  media: AdminReferences["media"];
  change: (blocks: RichBlock[]) => void;
}) {
  const [next, setNext] = useState<RichBlock["type"]>("paragraph");
  const editor = useRef<HTMLDivElement>(null);
  const icons = {
    heading: "content",
    paragraph: "drafts",
    list: "overview",
    quote: "contact",
    code: "settings",
    table: "sidebar",
    image: "portrait",
  };
  const update = (index: number, block: RichBlock) =>
    change(blocks.map((value, i) => (i === index ? block : value)));
  function move(index: number, delta: number) {
    const copy = [...blocks];
    [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
    change(copy);
    const target = index + delta;
    const control =
      target === 0
        ? "down"
        : target === blocks.length - 1
          ? "up"
          : delta < 0
            ? "up"
            : "down";
    requestAnimationFrame(() =>
      editor.current
        ?.querySelector<HTMLButtonElement>(
          `[data-record-block="${target}"] [data-move="${control}"]`,
        )
        ?.focus(),
    );
  }
  return (
    <div className="admin-form record-block-editor" ref={editor}>
      <h3>
        {phrase(locale, "Content blocks", "كتل المحتوى", "İçerik blokları")}
      </h3>
      {blocks.map((block, index) => {
        const kind = blockTypes.find(([key]) => key === block.type)!;
        const replace = (value: RichBlock) => update(index, value);
        return (
          <fieldset
            key={index}
            className="record-block"
            data-record-block={index}
          >
            <legend>
              <AdminIcon name={icons[block.type]} /> {index + 1} ·{" "}
              {phrase(locale, kind[1], kind[2], kind[3])}
            </legend>
            {block.type === "heading" && (
              <div className="admin-inline">
                <label>
                  {phrase(locale, "Heading text", "نص العنوان", "Başlık metni")}
                  <input
                    value={block.text}
                    onChange={(e) =>
                      replace({ ...block, text: e.target.value })
                    }
                  />
                </label>
                <label>
                  {phrase(locale, "Level", "المستوى", "Düzey")}
                  <select
                    value={block.level}
                    onChange={(e) =>
                      replace({
                        ...block,
                        level: e.target.value === "4" ? 4 : 3,
                      })
                    }
                  >
                    <option>3</option>
                    <option>4</option>
                  </select>
                </label>
              </div>
            )}
            {(block.type === "paragraph" || block.type === "quote") && (
              <InlineEditor
                locale={locale}
                value={block.content}
                change={(content) => replace({ ...block, content })}
              />
            )}
            {block.type === "list" && (
              <div className="admin-form">
                <label>
                  <input
                    type="checkbox"
                    checked={block.ordered}
                    onChange={(e) =>
                      replace({ ...block, ordered: e.target.checked })
                    }
                  />
                  {phrase(locale, "Numbered", "مرقّمة", "Numaralı")}
                </label>
                {block.items.map((item, pos) => (
                  <Fragment key={pos}>
                    <InlineEditor
                      locale={locale}
                      value={item}
                      change={(line) =>
                        replace({
                          ...block,
                          items: block.items.map((entry, i) =>
                            i === pos ? line : entry,
                          ),
                        })
                      }
                    />
                    <button
                      className="ui-button ui-button--outline"
                      type="button"
                      onClick={() =>
                        replace({
                          ...block,
                          items: block.items.filter((_, i) => i !== pos),
                        })
                      }
                    >
                      {phrase(
                        locale,
                        "Remove list item",
                        "إزالة عنصر القائمة",
                        "Liste öğesini kaldır",
                      )}
                    </button>
                  </Fragment>
                ))}
                <button
                  type="button"
                  className="ui-button ui-button--outline"
                  onClick={() =>
                    replace({ ...block, items: [...block.items, [""]] })
                  }
                >
                  {phrase(locale, "Add item", "إضافة عنصر", "Öğe ekle")}
                </button>
              </div>
            )}
            {block.type === "code" && (
              <>
                <label>
                  {phrase(locale, "Code", "الشيفرة", "Kod")}
                  <textarea
                    dir="ltr"
                    rows={4}
                    value={block.code}
                    onChange={(e) =>
                      replace({ ...block, code: e.target.value })
                    }
                  />
                </label>
                <label>
                  {phrase(
                    locale,
                    "Programming language",
                    "لغة البرمجة",
                    "Programlama dili",
                  )}
                  <input
                    value={block.language ?? ""}
                    onChange={(e) =>
                      replace({
                        ...block,
                        language: e.target.value || undefined,
                      })
                    }
                  />
                </label>
              </>
            )}
            {block.type === "table" && (
              <>
                <label>
                  {phrase(locale, "Caption", "عنوان الجدول", "Tablo başlığı")}
                  <input
                    value={block.caption}
                    onChange={(e) =>
                      replace({ ...block, caption: e.target.value })
                    }
                  />
                </label>
                <label>
                  {phrase(
                    locale,
                    "Headers separated by |",
                    "رؤوس الأعمدة مفصولة بـ |",
                    "Başlıkları | ile ayırın",
                  )}
                  <input
                    value={block.headers.join("|")}
                    onChange={(e) =>
                      replace({ ...block, headers: e.target.value.split("|") })
                    }
                  />
                </label>
                <label>
                  {phrase(
                    locale,
                    "One row per line, cells separated by |",
                    "صف لكل سطر، والخلايا مفصولة بـ |",
                    "Her satıra bir sıra, hücreleri | ile ayırın",
                  )}
                  <textarea
                    rows={4}
                    value={block.rows.map((row) => row.join("|")).join("\n")}
                    onChange={(e) =>
                      replace({
                        ...block,
                        rows: e.target.value
                          .split("\n")
                          .map((row) => row.split("|")),
                      })
                    }
                  />
                </label>
              </>
            )}
            {block.type === "image" && (
              <>
                <label>
                  {phrase(
                    locale,
                    "Approved image",
                    "الصورة المعتمدة",
                    "Onaylı görsel",
                  )}
                  <select
                    value={block.assetId}
                    onChange={(e) =>
                      replace({ ...block, assetId: e.target.value })
                    }
                  >
                    <option value="">
                      {phrase(locale, "Select", "اختر", "Seçin")}
                    </option>
                    {media
                      .filter((item) => item.kind === "image")
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.width} × {item.height} · {item.id.slice(0, 8)}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  {phrase(
                    locale,
                    "Alternative text",
                    "النص البديل",
                    "Alternatif metin",
                  )}
                  <input
                    value={block.alt}
                    onChange={(e) => replace({ ...block, alt: e.target.value })}
                  />
                </label>
                <label>
                  {phrase(locale, "Caption", "التعليق", "Açıklama")}
                  <input
                    value={block.caption ?? ""}
                    onChange={(e) =>
                      replace({
                        ...block,
                        caption: e.target.value || undefined,
                      })
                    }
                  />
                </label>
              </>
            )}
            <div className="record-row record-block-actions">
              <button
                type="button"
                data-move="up"
                className="ui-button ui-button--outline"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                {phrase(locale, "Move up", "نقل لأعلى", "Yukarı taşı")}
              </button>
              <button
                type="button"
                data-move="down"
                className="ui-button ui-button--outline"
                disabled={index === blocks.length - 1}
                onClick={() => move(index, 1)}
              >
                {phrase(locale, "Move down", "نقل لأسفل", "Aşağı taşı")}
              </button>
              <button
                type="button"
                className="ui-button ui-button--outline"
                disabled={blocks.length >= 100}
                onClick={() =>
                  change([
                    ...blocks.slice(0, index + 1),
                    structuredClone(block),
                    ...blocks.slice(index + 1),
                  ])
                }
              >
                {phrase(
                  locale,
                  "Duplicate block",
                  "تكرار الكتلة",
                  "Bloğu çoğalt",
                )}
              </button>
              <button
                type="button"
                className="ui-button ui-button--outline"
                onClick={() => change(blocks.filter((_, i) => i !== index))}
              >
                {phrase(locale, "Remove block", "إزالة الكتلة", "Bloğu kaldır")}
              </button>
            </div>
          </fieldset>
        );
      })}
      <div className="admin-inline">
        <label>
          {phrase(locale, "Block type", "نوع الكتلة", "Blok türü")}
          <select
            value={next}
            onChange={(e) => setNext(e.target.value as RichBlock["type"])}
          >
            {blockTypes.map(([key, en, ar, tr]) => (
              <option key={key} value={key}>
                {phrase(locale, en, ar, tr)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="ui-button ui-button--outline"
          disabled={blocks.length >= 100}
          onClick={() => change([...blocks, emptyBlock(next)])}
        >
          {phrase(locale, "Add block", "إضافة كتلة", "Blok ekle")}
        </button>
      </div>
    </div>
  );
}
