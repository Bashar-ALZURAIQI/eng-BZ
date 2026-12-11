import { z } from "zod";
import { readOwnerAccess } from "../../../../../../lib/owner/authorization";
import {
  loadVaultObject,
  vaultContentDisposition,
  vaultDeliveryHeaders,
} from "../../../../../../lib/vault/delivery";

export const runtime = "nodejs";

// PDFs are delivered only as an attachment after explicit owner action. The
// inline preview route rejects them, so no browser viewer executes the file.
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
  if (!object)
    return new Response(null, { status: 404, headers: vaultDeliveryHeaders });

  return new Response(object.bytes as unknown as BodyInit, {
    headers: {
      ...vaultDeliveryHeaders,
      "Content-Type":
        object.mime === "application/pdf" ? "application/pdf" : object.mime,
      "Content-Length": String(object.bytes.byteLength),
      "Content-Disposition": vaultContentDisposition(object.filename, false),
    },
  });
}
