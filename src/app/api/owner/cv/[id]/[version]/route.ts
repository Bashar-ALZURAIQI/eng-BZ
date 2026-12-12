import { z } from "zod";
import { cvDocument } from "../../../../../../lib/cv/document";
import { chromiumCvRenderer } from "../../../../../../lib/cv/pdf";
import { readOwnerAccess } from "../../../../../../lib/owner/authorization";
import { vaultDeliveryHeaders } from "../../../../../../lib/vault/delivery";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; version: string }> },
) {
  const access = await readOwnerAccess();
  if (access.status !== "aal2")
    return new Response(null, { status: 403, headers: vaultDeliveryHeaders });
  const input = z
    .object({ id: z.uuid(), version: z.uuid() })
    .safeParse(await params);
  const missing = () =>
    new Response(null, { status: 404, headers: vaultDeliveryHeaders });
  if (!input.success) return missing();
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
  if (result.error || !versionList.success) return missing();
  const version = versionList.data.versions.find(
    ({ id }) => id === input.data.version,
  );
  if (!version) return missing();
  const document = cvDocument.safeParse({
    ...version.snapshot,
    locale: version.locale,
    template: version.template,
  });
  if (!document.success) return missing();
  try {
    const bytes = await chromiumCvRenderer.render(document.data);
    const live = await access.client.rpc("owner_security_context");
    if (live.error || live.data !== "aal2")
      return new Response(null, { status: 403, headers: vaultDeliveryHeaders });
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...vaultDeliveryHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="cv.pdf"',
      },
    });
  } catch {
    return new Response(null, { status: 503, headers: vaultDeliveryHeaders });
  }
}
