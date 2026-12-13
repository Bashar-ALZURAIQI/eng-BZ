import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { z } from "zod";
import { createOwnerClient } from "../../../lib/owner/client";
import { readOwnerEnvironment } from "../../../lib/owner/environment";
import { hasOwnerCookie, trustedMutation } from "../../../lib/owner/policy";
import { createPublicSupabaseClient } from "../../../lib/supabase/server";
import {
  vaultContentDisposition,
  vaultDeliveryHeaders,
} from "../../../lib/vault/delivery";
import { verifyVaultUpload } from "../../../lib/vault/integrity";

const bodyShape = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  access: z.enum(["view", "download"]),
});
const redemptionShape = z.object({
  bucket: z.enum([
    "eng-bz-shared-documents",
    "eng-bz-public-media",
    "eng-bz-private-exports",
  ]),
  path: z.string().min(1).max(512),
  mime: z.enum(["application/pdf", "image/webp"]),
  bytes: z
    .number()
    .int()
    .positive()
    .max(25 * 1024 * 1024),
  checksum: z.string().regex(/^[a-f0-9]{64}$/),
});
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const responseHeaders = {
  ...vaultDeliveryHeaders,
  "Referrer-Policy": "no-referrer",
};

async function readBody(request: Request) {
  const stream = request.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  while (true) {
    const { value, done } = await stream.read();
    if (done) return JSON.parse(text + decoder.decode());
    bytes += value.byteLength;
    if (bytes > 512) {
      await stream.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function POST(request: Request) {
  const deny = () =>
    new Response(null, { status: 404, headers: responseHeaders });
  const environment = readOwnerEnvironment();
  if (!environment || !trustedMutation(request.headers, environment.origin))
    return deny();
  try {
    const input = bodyShape.safeParse(await readBody(request));
    if (!input.success) return deny();
    const store = await cookies();
    let sessionJwt = request.headers
      .get("authorization")
      ?.match(/^Bearer ([\w.-]{20,8192})$/i)?.[1];
    if (!sessionJwt && hasOwnerCookie(store.getAll(), environment.cookieName)) {
      const auth = createOwnerClient(environment, {
        getAll: () => store.getAll(),
      });
      sessionJwt = (await auth.auth.getSession()).data.session?.access_token;
    }
    const mediaGrant = randomBytes(32).toString("base64url");
    const grantHash = hash(mediaGrant);
    const requester = createPublicSupabaseClient({
      accessToken: sessionJwt,
    });
    const { data, error } = await requester.rpc("redeem_vault_share", {
      p_hash: hash(input.data.token),
      p_grant_hash: grantHash,
      p_access: input.data.access,
    });
    const result = redemptionShape.safeParse(data);
    if (error || !result.success) return deny();
    const asset = result.data;
    let object = await createPublicSupabaseClient({
      accessToken: sessionJwt,
      mediaGrant,
    })
      .storage.from(asset.bucket)
      .download(asset.path);
    const grantIsLive = async () => {
      const check = await requester.rpc("check_vault_share_grant", {
        p_hash: grantHash,
        p_bucket: asset.bucket,
        p_path: asset.path,
      });
      return !check.error && check.data === true;
    };
    const hostedKey = process.env.ENG_BZ_RESTRICTED_STORAGE_KEY;
    if (
      (!object.data || object.error) &&
      environment.secure &&
      hostedKey?.match(/^sb_secret_[\w-]+$/) &&
      (await grantIsLive())
    ) {
      const storage = createClient(environment.url, hostedKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: {
          fetch: (input, options) =>
            fetch(input, { ...options, cache: "no-store", redirect: "error" }),
        },
      }).storage;
      object = await storage.from(asset.bucket).download(asset.path);
    }
    if (
      !object.data ||
      object.error ||
      !(await verifyVaultUpload(object.data, {
        mime: asset.mime,
        byteSize: asset.bytes,
        checksum: asset.checksum,
      })) ||
      !(await grantIsLive())
    )
      return deny();

    return new Response(object.data, {
      headers: {
        ...responseHeaders,
        "Content-Type": asset.mime,
        "Content-Disposition": vaultContentDisposition(
          asset.mime === "application/pdf" ? "shared.pdf" : "shared.webp",
          input.data.access === "view",
        ),
      },
    });
  } catch {
    return deny();
  }
}
