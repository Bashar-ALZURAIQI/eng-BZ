import { z } from "zod";
import { cvDocument } from "../../../../../../../lib/cv/document";
import { renderCvDocx } from "../../../../../../../lib/cv/docx";
import { cvPhoto } from "../../../../../../../lib/cv/photo";
import { readOwnerAccess } from "../../../../../../../lib/owner/authorization";
import { vaultDeliveryHeaders } from "../../../../../../../lib/vault/delivery";

export const runtime = "nodejs";

const ids = z.object({ id: z.uuid(), version: z.uuid() });
const profile = z.object({
  profile: z.object({ status: z.string() }),
  versions: z.array(
    z.object({
      id: z.uuid(),
      locale: z.string(),
      template: z.string(),
      snapshot: z.record(z.string(), z.unknown()),
    }),
  ),
});
const respond = (status: number) =>
  new Response(null, { status, headers: vaultDeliveryHeaders });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; version: string }> },
) {
  const access = await readOwnerAccess();
  if (access.status !== "aal2") return respond(403);
  const request = ids.safeParse(await params);
  if (!request.success) return respond(404);
  const args = { p_id: request.data.id };
  const result = await access.client.rpc("cv_profile_detail", args);
  const detail = profile.safeParse(result.data);
  if (
    result.error ||
    !detail.success ||
    detail.data.profile.status === "archived"
  )
    return respond(404);
  const version = detail.data.versions.find(
    ({ id }) => id === request.data.version,
  );
  if (!version) return respond(404);
  const data = cvDocument.safeParse({
    ...version.snapshot,
    locale: version.locale,
    template: version.template,
  });
  if (!data.success) return respond(404);
  try {
    const portrait = data.data.config.portrait;
    const photo = portrait ? await cvPhoto(access.client, portrait) : null;
    if (portrait && !photo) return respond(409);
    const bytes = await renderCvDocx({
      ...data.data,
      photo: photo ?? undefined,
    });
    const current = await access.client.rpc("cv_profile_detail", args);
    const latest = profile.safeParse(current.data);
    if (
      current.error ||
      !latest.success ||
      latest.data.profile.status === "archived" ||
      !latest.data.versions.some(({ id }) => id === request.data.version)
    )
      return respond(404);
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...vaultDeliveryHeaders,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="cv-${data.data.locale}-${data.data.template}.docx"`,
      },
    });
  } catch {
    return respond(503);
  }
}
