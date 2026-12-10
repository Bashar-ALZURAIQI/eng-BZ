import { z } from "zod";
import { ownerMutation } from "../../../../lib/owner/authorization";
import { privateCache } from "../../../../lib/owner/policy";
import {
  vaultFileTypes,
  vaultKinds,
  type VaultIssue,
} from "../../../../lib/vault/files";
import { storeVaultUpload } from "../../../../lib/vault/upload";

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

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(declaredLength) || declaredLength <= 0)
    return reply({ state: "invalid", issue: "size" }, 411);
  if (declaredLength > maxBody)
    return reply({ state: "invalid", issue: "size" }, 413);

  const owner = await ownerMutation("aal2");
  if (!owner) return reply({ state: "blocked" }, 403);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply({ state: "invalid", issue: "type" }, 400);
  }
  const file = form.get("file");
  const parsedKind = kind.safeParse(form.get("kind"));
  if (!(file instanceof File) || !parsedKind.success)
    return reply({ state: "invalid", issue: "type" }, 422);

  const result = await storeVaultUpload(owner.client, {
    bytes: new Uint8Array(await file.arrayBuffer()),
    filename: file.name,
    declaredMime: file.type,
    kind: parsedKind.data,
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
