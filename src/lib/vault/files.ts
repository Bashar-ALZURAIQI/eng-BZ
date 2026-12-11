export const vaultKinds = ["image", "document", "portrait"] as const;
export type VaultKind = (typeof vaultKinds)[number];

export type VaultFileType = "pdf" | "jpeg" | "png" | "webp";

export const vaultLimits = {
  softBytes: 700 * 1024 * 1024,
  hardBytes: 800 * 1024 * 1024,
  softFiles: 600,
  hardFiles: 700,
  minImageSide: 16,
  maxImageSide: 8192,
} as const;

type FileDefinition = {
  readonly mime: string;
  readonly extension: string;
  readonly maxBytes: number;
  readonly image: boolean;
};

export const vaultFileTypes: Record<VaultFileType, FileDefinition> = {
  pdf: {
    mime: "application/pdf",
    extension: "pdf",
    maxBytes: 20 * 1024 * 1024,
    image: false,
  },
  jpeg: {
    mime: "image/jpeg",
    extension: "jpg",
    maxBytes: 10 * 1024 * 1024,
    image: true,
  },
  png: {
    mime: "image/png",
    extension: "png",
    maxBytes: 15 * 1024 * 1024,
    image: true,
  },
  webp: {
    mime: "image/webp",
    extension: "webp",
    maxBytes: 10 * 1024 * 1024,
    image: true,
  },
};

export type VaultIssue =
  "empty" | "type" | "signature" | "size" | "dimensions" | "name";

export type VaultValidFile = {
  readonly type: VaultFileType;
  readonly mime: string;
  readonly extension: string;
  readonly byteSize: number;
  readonly width: number | null;
  readonly height: number | null;
  readonly displayName: string;
};

export type VaultValidation =
  | { readonly ok: true; readonly file: VaultValidFile }
  | { readonly ok: false; readonly issue: VaultIssue };

const byExtension: Record<string, VaultFileType> = {
  pdf: "pdf",
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "png",
  webp: "webp",
};

const byMime = new Map(
  Object.entries(vaultFileTypes).map(([type, definition]) => [
    definition.mime,
    type as VaultFileType,
  ]),
);

function startsWith(bytes: Uint8Array, value: readonly number[], at = 0) {
  if (bytes.length < at + value.length) return false;
  return value.every((byte, index) => bytes[at + index] === byte);
}

export function detectSignature(bytes: Uint8Array): VaultFileType | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return "png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  )
    return "webp";
  return null;
}

function declaredType(filename: string, declaredMime: string) {
  const mime = declaredMime.split(";")[0]?.trim().toLowerCase() ?? "";
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  const fromMime = byMime.get(mime);
  const fromExtension = byExtension[extension];
  if (!fromMime || !fromExtension) return null;
  return fromMime === fromExtension ? fromMime : null;
}

function view(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function pngSize(bytes: Uint8Array) {
  if (bytes.length < 24 || !startsWith(bytes, [0x49, 0x48, 0x44, 0x52], 12))
    return null;
  const data = view(bytes);
  return { width: data.getUint32(16), height: data.getUint32(20) };
}

function jpegSize(bytes: Uint8Array) {
  const data = view(bytes);
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === undefined) return null;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset += 2;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return null;
    const length = data.getUint16(offset + 2);
    if (length < 2) return null;
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    )
      return {
        height: data.getUint16(offset + 5),
        width: data.getUint16(offset + 7),
      };
    offset += 2 + length;
  }
  return null;
}

function webpSize(bytes: Uint8Array) {
  if (bytes.length < 30) return null;
  const data = view(bytes);
  if (startsWith(bytes, [0x56, 0x50, 0x38, 0x20], 12)) {
    if (!startsWith(bytes, [0x9d, 0x01, 0x2a], 23)) return null;
    return {
      width: data.getUint16(26, true) & 0x3fff,
      height: data.getUint16(28, true) & 0x3fff,
    };
  }
  if (startsWith(bytes, [0x56, 0x50, 0x38, 0x4c], 12)) {
    if (bytes[20] !== 0x2f) return null;
    const bits = data.getUint32(21, true);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >>> 14) & 0x3fff) + 1,
    };
  }
  if (startsWith(bytes, [0x56, 0x50, 0x38, 0x58], 12)) {
    return {
      width: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)),
      height: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)),
    };
  }
  return null;
}

export function imageDimensions(bytes: Uint8Array, type: VaultFileType) {
  if (type === "png") return pngSize(bytes);
  if (type === "jpeg") return jpegSize(bytes);
  if (type === "webp") return webpSize(bytes);
  return null;
}

export function sanitizeFilename(value: string) {
  const base = value.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, 180).toWellFormed();
}

function hasPdfBoundaries(bytes: Uint8Array) {
  const header = Buffer.from(bytes.subarray(0, 9)).toString("latin1");
  const tail = Buffer.from(bytes.subarray(-1024)).toString("latin1");
  return (
    /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(header) &&
    /(?:^|[\r\n])%%EOF[\x00\t\n\f\r ]*$/.test(tail)
  );
}

export function validateVaultUpload(input: {
  readonly filename: string;
  readonly declaredMime: string;
  readonly bytes: Uint8Array;
  readonly kind: VaultKind;
}): VaultValidation {
  if (input.bytes.length === 0) return { ok: false, issue: "empty" };
  const type = declaredType(input.filename, input.declaredMime);
  if (!type) return { ok: false, issue: "type" };
  const definition = vaultFileTypes[type];
  if (detectSignature(input.bytes) !== type)
    return { ok: false, issue: "signature" };
  if (input.kind === "document" && definition.image)
    return { ok: false, issue: "type" };
  if (input.kind !== "document" && !definition.image)
    return { ok: false, issue: "type" };
  if (input.bytes.length > definition.maxBytes)
    return { ok: false, issue: "size" };
  if (type === "pdf" && !hasPdfBoundaries(input.bytes))
    return { ok: false, issue: "signature" };

  let size: { width: number; height: number } | null = null;
  if (definition.image) {
    size = imageDimensions(input.bytes, type);
    if (!size) return { ok: false, issue: "dimensions" };
    if (
      size.width < vaultLimits.minImageSide ||
      size.height < vaultLimits.minImageSide ||
      size.width > vaultLimits.maxImageSide ||
      size.height > vaultLimits.maxImageSide
    )
      return { ok: false, issue: "dimensions" };
  }

  const displayName = sanitizeFilename(input.filename);
  return {
    ok: true,
    file: {
      type,
      mime: definition.mime,
      extension: definition.extension,
      byteSize: input.bytes.length,
      width: size?.width ?? null,
      height: size?.height ?? null,
      displayName: displayName || `upload.${definition.extension}`,
    },
  };
}
