import { z } from "zod";
import { readOwnerAccess } from "../../../../../../lib/owner/authorization";
import { renderVaultPreview } from "../../../../../../lib/vault/images";
import {
  isPreviewMime,
  loadVaultObject,
  vaultContentDisposition,
  vaultDeliveryHeaders,
} from "../../../../../../lib/vault/delivery";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const access = await readOwnerAccess();
  if (access.status !== "aal2")
    return new Response(null, { status: 403, headers: vaultDeliveryHeaders });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success)
    return new Response(null, { status: 404, headers: vaultDeliveryHeaders });

  const object = await loadVaultObject(access.client, id.data);
  if (!object || !isPreviewMime(object.mime))
    return new Response(null, { status: 404, headers: vaultDeliveryHeaders });

  const preview = await renderVaultPreview(object.bytes, object.mime);
  if (!preview)
    return new Response(null, { status: 404, headers: vaultDeliveryHeaders });

  return new Response(new Uint8Array(preview), {
    headers: {
      ...vaultDeliveryHeaders,
      "Content-Type": "image/webp",
      "Content-Length": String(preview.byteLength),
      "Content-Disposition": vaultContentDisposition(
        "vault-preview.webp",
        true,
      ),
    },
  });
}
