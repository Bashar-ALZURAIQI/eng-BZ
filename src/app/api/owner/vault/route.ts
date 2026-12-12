import { z } from "zod";
import { ownerMutation } from "../../../../lib/owner/authorization";
import { privateCache } from "../../../../lib/owner/policy";
import {
  vaultFileTypes,
  vaultKinds,
  type VaultIssue,
} from "../../../../lib/vault/files";
import {
  isVaultUploadId,
  storeVaultUpload,
} from "../../../../lib/vault/upload";
import {
  documentRenditionPresets,
  storeVaultDocumentRendition,
} from "../../../../lib/vault/renditions";

export const runtime = "nodejs";

const headers = {
  "Cache-Control": privateCache,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const maxBody = vaultFileTypes.pdf.maxBytes + 64 * 1024;

function reply(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

const issueStatus: Record<VaultIssue, number> = {
  empty: 415,
  type: 415,
  signature: 415,
  size: 413,
  dimensions: 422,
  name: 422,
};

const kind = z.enum(vaultKinds);

type BodyRead =
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly reason: "size" | "empty" };

// Content-Length is advisory: a client can omit, shrink or lie about it.
// Enforce the byte ceiling on the stream itself before multipart parsing.
async function readBodyWithLimit(
  request: Request,
  limit: number,
): Promise<BodyRead> {
  if (!request.body) return { ok: false, reason: "empty" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        return { ok: false, reason: "size" };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) return { ok: false, reason: "empty" };
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes };
}

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(declaredLength) || declaredLength <= 0)
    return reply({ state: "invalid", issue: "size" }, 411);
  if (declaredLength > maxBody)
    return reply({ state: "invalid", issue: "size" }, 413);

  const owner = await ownerMutation("aal2");
  if (!owner) return reply({ state: "blocked" }, 403);

  const uploadId = request.headers.get("x-vault-upload-id");
  if (uploadId !== null && !isVaultUploadId(uploadId))
    return reply({ state: "invalid", issue: "type" }, 422);

  const body = await readBodyWithLimit(request, maxBody);
  if (!body.ok)
    return reply(
      { state: "invalid", issue: body.reason === "size" ? "size" : "type" },
      body.reason === "size" ? 413 : 400,
    );

  let form: FormData;
  try {
    const contentType = request.headers.get("content-type");
    form = await new Response(body.bytes as unknown as BodyInit, {
      headers: contentType ? { "Content-Type": contentType } : undefined,
    }).formData();
  } catch {
    return reply({ state: "invalid", issue: "type" }, 400);
  }
  const file = form.get("file");
  const parsedKind = kind.safeParse(form.get("kind"));
  if (!(file instanceof File) || !parsedKind.success)
    return reply({ state: "invalid", issue: "type" }, 422);

  if (form.get("mode") === "rendition") {
    const source = z.uuid().safeParse(form.get("source"));
    const preset = z
      .enum(documentRenditionPresets)
      .safeParse(form.get("preset"));
    if (!source.success || !preset.success)
      return reply({ state: "invalid", issue: "type" }, 422);
    const rendition = await storeVaultDocumentRendition(owner.client, {
      bytes: new Uint8Array(await file.arrayBuffer()),
      filename: file.name,
      declaredMime: file.type,
      sourceId: source.data,
      preset: preset.data,
      uploadId: uploadId ?? undefined,
    });
    if (rendition.state === "uploaded") return reply(rendition, 201);
    if (rendition.state === "invalid")
      return reply(rendition, issueStatus[rendition.issue]);
    if (rendition.state === "blocked") return reply(rendition, 403);
    if (rendition.state === "quota") return reply(rendition, 507);
    if (rendition.state === "conflict") return reply(rendition, 409);
    return reply(rendition, 503);
  }

  const result = await storeVaultUpload(owner.client, {
    bytes: new Uint8Array(await file.arrayBuffer()),
    filename: file.name,
    declaredMime: file.type,
    kind: parsedKind.data,
    uploadId: uploadId ?? undefined,
  });
  if (result.state === "uploaded") return reply(result, 201);
  if (result.state === "invalid")
    return reply(result, issueStatus[result.issue]);
  if (result.state === "blocked") return reply(result, 403);
  if (result.state === "quota") return reply(result, 507);
  if (result.state === "conflict") return reply(result, 409);
  return reply(result, 503);
}

export function GET() {
  return new Response(null, {
    status: 405,
    headers: { ...headers, Allow: "POST" },
  });
}
