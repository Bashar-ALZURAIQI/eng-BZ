import { hasText } from "./manual.ts";

type InlineLink = { readonly text: string; readonly href: string };
export type InlineContent = readonly (string | InlineLink)[];
export type RichBlock =
  | { readonly type: "heading"; readonly level: 3 | 4; readonly text: string }
  | { readonly type: "paragraph" | "quote"; readonly content: InlineContent }
  | {
      readonly type: "list";
      readonly ordered: boolean;
      readonly items: readonly InlineContent[];
    }
  | {
      readonly type: "image";
      readonly assetId: string;
      readonly alt: string;
      readonly caption?: string;
    }
  | {
      readonly type: "table";
      readonly caption: string;
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | {
      readonly type: "code";
      readonly code: string;
      readonly language?: string;
    };

export function isLocalPath(value: unknown): value is string {
  return (
    typeof value === "string" && /^\/(?!\/)[^\\\s\x00-\x1f\x7f]*$/u.test(value)
  );
}

export function isSafeRichLink(value: unknown): value is string {
  if (isLocalPath(value)) return true;
  if (
    typeof value !== "string" ||
    !value.startsWith("https://") ||
    /[\\\s\x00-\x1f\x7f]/u.test(value)
  )
    return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isInline(value: unknown): value is InlineContent {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (part: unknown) =>
        hasText(part) ||
        (isObject(part) && hasText(part.text) && isSafeRichLink(part.href)),
    )
  );
}

export function isRichContent(value: unknown): value is readonly RichBlock[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((block: unknown) => {
    if (!isObject(block)) return false;
    switch (block.type) {
      case "heading":
        return (block.level === 3 || block.level === 4) && hasText(block.text);
      case "paragraph":
      case "quote":
        return isInline(block.content);
      case "list":
        return (
          typeof block.ordered === "boolean" &&
          Array.isArray(block.items) &&
          block.items.length > 0 &&
          block.items.every(isInline)
        );
      case "image":
        return (
          typeof block.assetId === "string" &&
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(block.assetId) &&
          hasText(block.alt) &&
          (block.caption === undefined || hasText(block.caption))
        );
      case "table": {
        const { caption, headers, rows } = block;
        return (
          hasText(caption) &&
          Array.isArray(headers) &&
          headers.length > 0 &&
          headers.every(hasText) &&
          Array.isArray(rows) &&
          rows.length > 0 &&
          rows.every(
            (row: unknown) =>
              Array.isArray(row) &&
              row.length === headers.length &&
              row.every(hasText),
          )
        );
      }
      case "code":
        return (
          hasText(block.code) &&
          (block.language === undefined || hasText(block.language))
        );
      default:
        return false;
    }
  });
}
