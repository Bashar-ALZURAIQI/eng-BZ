import { randomUUID } from "node:crypto";
import { z } from "zod";
import { cvDocument } from "../../../../../../lib/cv/document";
import { chromiumCvRenderer } from "../../../../../../lib/cv/pdf";
import { cvPhoto } from "../../../../../../lib/cv/photo";
import {
  ownerMutation,
  readOwnerAccess,
} from "../../../../../../lib/owner/authorization";
import { attestCvExport } from "../../../../../../lib/vault/attestation";
import { vaultDeliveryHeaders } from "../../../../../../lib/vault/delivery";
import {
  vaultChecksum,
  verifyVaultUpload,
} from "../../../../../../lib/vault/integrity";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; version: string }> };
const ids = z.object({ id: z.uuid(), version: z.uuid() });
const storedPdf = z.object({
  path: z.string(),
  sha256: z.string(),
  bytes: z.number(),
  object: z.uuid(),
  version: z.string(),
});
const status = (code: number) =>
  new Response(null, { status: code, headers: vaultDeliveryHeaders });
const mime = "application/pdf";
const bucket = "eng-bz-private-exports";
function unavailable(stage: string) {
  console.error("CV PDF export failed:", stage);
  return status(503);
}

export async function GET(request: Request, { params }: Context) {
  const access = await readOwnerAccess();
  if (access.status !== "aal2") return status(403);
  const input = ids.safeParse(await params);
  if (!input.success) return status(404);
  const args = { p_profile: input.data.id, p_revision: input.data.version };
  const result = await access.client.rpc("cv_private_export", args);
  const approved = storedPdf.safeParse(result.data);
  if (result.error || !approved.success) return status(404);
  const pdf = approved.data;
  const stored = await access.client.storage.from(bucket).download(pdf.path);
  if (
    stored.error ||
    !(await verifyVaultUpload(stored.data, {
      mime,
      byteSize: pdf.bytes,
      checksum: pdf.sha256,
    }))
  )
    return status(404);
  const current = await access.client.rpc("cv_private_export", args);
  const latest = storedPdf.safeParse(current.data);
  if (
    current.error ||
    !latest.success ||
    pdf.object !== latest.data.object ||
    pdf.version !== latest.data.version
  )
    return status(404);
  const print = new URL(request.url).searchParams.get("output") === "print";
  return new Response(stored.data, {
    headers: {
      ...vaultDeliveryHeaders,
      "Content-Type": mime,
      "Content-Disposition": `${print ? "inline" : "attachment"}; filename="cv.pdf"`,
    },
  });
}

export async function POST(request: Request, { params }: Context) {
  const access = await ownerMutation("aal2");
  if (!access) return status(403);
  const input = ids.safeParse(await params);
  if (!input.success) return status(404);
  const args = { p_profile: input.data.id, p_revision: input.data.version };
  const output = new URL(request.url);
  const location =
    output.pathname +
    (output.searchParams.get("output") === "print" ? "?output=print" : "");
  const ready = () =>
    new Response(null, {
      status: 303,
      headers: { ...vaultDeliveryHeaders, Location: location },
    });
  const existing = await access.client.rpc("cv_private_export", args);
  if (existing.error) return unavailable("lookup");
  if (storedPdf.safeParse(existing.data).success) return ready();
  const key = process.env.ENG_BZ_VAULT_PROCESSING_KEY;
  if (!key || !/^[0-9a-f]{64}$/.test(key)) return unavailable("configuration");
  const result = await access.client.rpc("cv_profile_detail", {
    p_id: input.data.id,
  });
  const versionList = z
    .object({
      versions: z.array(
        z.object({
          id: z.uuid(),
          locale: z.string(),
          template: z.string(),
          snapshot: z.object({
            name: z.string(),
            target: z.string(),
            config: z.unknown(),
            records: z.unknown(),
            sections: z.unknown(),
          }),
        }),
      ),
    })
    .safeParse(result.data);
  if (result.error || !versionList.success) return status(404);
  const version = versionList.data.versions.find(
    ({ id }) => id === input.data.version,
  );
  if (!version) return status(404);
  const document = cvDocument.safeParse({
    ...version.snapshot,
    locale: version.locale,
    template: version.template,
  });
  if (!document.success) return status(404);
  let stage = "render";
  try {
    const portrait = document.data.config.portrait;
    const photo = portrait ? await cvPhoto(access.client, portrait) : null;
    if (portrait && !photo) return status(409);
    const bytes = await chromiumCvRenderer.render({
      ...document.data,
      photo: photo ?? undefined,
    });
    stage = "storage";
    if (bytes.byteLength > 20 * 1024 * 1024) return status(413);
    const current = await access.client.auth.getClaims();
    const identity = z
      .object({ sub: z.uuid(), session_id: z.uuid() })
      .safeParse(current.data?.claims);
    if (current.error || !identity.success) return status(403);
    const asset = randomUUID();
    const path = `${identity.data.sub}/${asset}.pdf`;
    const storage = access.client.storage.from(bucket);
    const upload = await storage.upload(path, bytes, {
      contentType: mime,
      upsert: false,
      cacheControl: "0",
    });
    if (upload.error) return unavailable("upload");
    const before = await storage.info(path);
    if (before.error || !before.data.id || !before.data.version)
      return unavailable("object identity");
    const checksum = vaultChecksum(bytes);
    const stored = await storage.download(path);
    if (
      stored.error ||
      !(await verifyVaultUpload(stored.data, {
        mime,
        byteSize: bytes.byteLength,
        checksum,
      }))
    )
      return unavailable("checksum");
    const after = await storage.info(path);
    if (
      after.error ||
      after.data.id !== before.data.id ||
      after.data.version !== before.data.version
    )
      return status(409);
    const proof = attestCvExport(
      key,
      { user: identity.data.sub, session: identity.data.session_id },
      {
        ...args,
        p_asset: asset,
        p_object: before.data.id,
        p_version: before.data.version,
        p_sha256: checksum,
        p_bytes: bytes.byteLength,
      },
    );
    stage = "registration";
    const finalized = await access.client.rpc("cv_register_export", proof);
    const selected = await access.client.rpc("cv_private_export", args);
    const winner = storedPdf.safeParse(selected.data);
    if (!selected.error && winner.success) {
      if (winner.data.path !== path) await storage.remove([path]);
      return ready();
    }
    return finalized.error?.code === "54000" ? status(507) : unavailable(stage);
  } catch {
    return unavailable(stage);
  }
}
