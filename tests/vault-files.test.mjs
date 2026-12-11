import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectSignature,
  imageDimensions,
  sanitizeFilename,
  validateVaultUpload,
} from "../src/lib/vault/files.ts";

function png(width = 512, height = 512) {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12, "ascii");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

function jpeg(width = 768, height = 512) {
  const bytes = Buffer.alloc(64);
  bytes.writeUInt16BE(0xffd8, 0);
  bytes.writeUInt16BE(0xffc0, 2);
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(height, 7);
  bytes.writeUInt16BE(width, 9);
  return bytes;
}

function webp(width = 640, height = 480) {
  const bytes = Buffer.alloc(30);
  bytes.write("RIFF", 0, "ascii");
  bytes.writeUInt32LE(22, 4);
  bytes.write("WEBP", 8, "ascii");
  bytes.write("VP8 ", 12, "ascii");
  bytes.writeUInt32LE(10, 16);
  bytes.write("000", 20, "ascii");
  Buffer.from([0x9d, 0x01, 0x2a]).copy(bytes, 23);
  bytes.writeUInt16LE(width, 26);
  bytes.writeUInt16LE(height, 28);
  return bytes;
}

function pdf(trailer = "") {
  return Buffer.from(`%PDF-1.7\n% Synthetic fixture\n${trailer}%%EOF\n`);
}

test("PDF uploads require a valid version line and a bounded final EOF marker", () => {
  for (const bytes of [
    Buffer.from("%PDF-1.7\ntruncated file"),
    Buffer.from("%PDF-custom\n%%EOF\n"),
    Buffer.concat([pdf(), Buffer.from("trailing data")]),
    Buffer.concat([pdf(), Buffer.alloc(1024, 0x20)]),
  ]) {
    assert.deepEqual(
      validateVaultUpload({
        filename: "report.pdf",
        declaredMime: "application/pdf",
        bytes,
        kind: "document",
      }),
      { ok: false, issue: "signature" },
    );
  }
});

test("detects only the approved file signatures", () => {
  assert.equal(detectSignature(png()), "png");
  assert.equal(detectSignature(jpeg()), "jpeg");
  assert.equal(detectSignature(webp()), "webp");
  assert.equal(detectSignature(pdf()), "pdf");
  assert.equal(detectSignature(Buffer.from("<svg></svg>")), null);
  assert.equal(detectSignature(Buffer.from("GIF89a")), null);
  assert.equal(detectSignature(Buffer.alloc(0)), null);
});

test("reads bounded image dimensions from headers", () => {
  assert.deepEqual(imageDimensions(png(320, 240), "png"), {
    width: 320,
    height: 240,
  });
  assert.deepEqual(imageDimensions(jpeg(1024, 768), "jpeg"), {
    width: 1024,
    height: 768,
  });
  assert.deepEqual(imageDimensions(webp(800, 600), "webp"), {
    width: 800,
    height: 600,
  });
  assert.equal(imageDimensions(pdf(), "pdf"), null);
});

test("accepts approved formats and keeps sanitized display names", () => {
  const accepted = [
    ["diagram.png", "image/png", png()],
    ["photo.jpeg", "image/jpeg", jpeg()],
    ["chart.webp", "image/webp", webp()],
    ["report.pdf", "application/pdf", pdf()],
  ];
  for (const [filename, declaredMime, bytes] of accepted) {
    const result = validateVaultUpload({
      filename,
      declaredMime,
      bytes,
      kind: filename.endsWith(".pdf") ? "document" : "image",
    });
    assert.equal(result.ok, true, filename);
    if (result.ok) assert.equal(result.file.byteSize, bytes.length);
  }
});

test("rejects mismatched, disguised and unsupported uploads", () => {
  const cases = [
    {
      expected: "type",
      input: {
        filename: "photo.png",
        declaredMime: "image/jpeg",
        bytes: png(),
        kind: "image",
      },
    },
    {
      expected: "signature",
      input: {
        filename: "photo.png",
        declaredMime: "image/png",
        bytes: Buffer.from("<html><script>alert(1)</script></html>"),
        kind: "image",
      },
    },
    {
      expected: "type",
      input: {
        filename: "archive.zip",
        declaredMime: "application/zip",
        bytes: Buffer.from("PK\u0003\u0004"),
        kind: "document",
      },
    },
    {
      expected: "type",
      input: {
        filename: "icon.svg",
        declaredMime: "image/svg+xml",
        bytes: Buffer.from("<svg></svg>"),
        kind: "image",
      },
    },
    {
      expected: "empty",
      input: {
        filename: "empty.png",
        declaredMime: "image/png",
        bytes: Buffer.alloc(0),
        kind: "image",
      },
    },
    {
      expected: "type",
      input: {
        filename: "report.pdf",
        declaredMime: "application/pdf",
        bytes: pdf(),
        kind: "image",
      },
    },
    {
      expected: "type",
      input: {
        filename: "diagram.png",
        declaredMime: "image/png",
        bytes: png(),
        kind: "document",
      },
    },
    {
      expected: "dimensions",
      input: {
        filename: "tiny.png",
        declaredMime: "image/png",
        bytes: png(8, 8),
        kind: "image",
      },
    },
    {
      expected: "dimensions",
      input: {
        filename: "huge.png",
        declaredMime: "image/png",
        bytes: png(9000, 512),
        kind: "image",
      },
    },
  ];
  for (const { expected, input } of cases) {
    assert.deepEqual(
      validateVaultUpload(input),
      { ok: false, issue: expected },
      input.filename,
    );
  }
});

test("enforces per-format application size limits", () => {
  const oversized = Buffer.alloc(10 * 1024 * 1024 + 1);
  jpeg().copy(oversized, 0);
  assert.deepEqual(
    validateVaultUpload({
      filename: "photo.jpg",
      declaredMime: "image/jpeg",
      bytes: oversized,
      kind: "image",
    }),
    { ok: false, issue: "size" },
  );

  const oversizedPdf = Buffer.alloc(20 * 1024 * 1024 + 1);
  pdf().copy(oversizedPdf, 0);
  assert.deepEqual(
    validateVaultUpload({
      filename: "report.pdf",
      declaredMime: "application/pdf",
      bytes: oversizedPdf,
      kind: "document",
    }),
    { ok: false, issue: "size" },
  );
});

test("sanitizes display names and drops path traversal", () => {
  assert.equal(sanitizeFilename("../../private/scan.png"), "scan.png");
  assert.equal(sanitizeFilename("..\\windows\\scan.png"), "scan.png");
  assert.equal(sanitizeFilename("  report   draft.pdf  "), "report draft.pdf");
  assert.equal(sanitizeFilename("\u0000\u001f"), "");
  assert.equal(sanitizeFilename("a".repeat(400)).length, 180);
});
