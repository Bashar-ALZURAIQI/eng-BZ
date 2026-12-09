import { z } from "zod";
import { readOwnerAccess } from "../../../../../lib/owner/authorization";
import { privateCache } from "../../../../../lib/owner/policy";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const access = await readOwnerAccess();
  const headers = {
    "Cache-Control": privateCache,
    "X-Content-Type-Options": "nosniff",
  };
  if (access.status !== "aal2")
    return new Response(null, { status: 403, headers });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404, headers });
  const path = await access.client.rpc("admin_image_path", { p_id: id.data });
  if (!path.data || path.error)
    return new Response(null, { status: 404, headers });
  const file = await access.client.storage
    .from("eng-bz-public-media")
    .download(path.data);
  if (
    !file.data ||
    file.error ||
    !/^image\/(png|jpeg|webp|avif)$/.test(file.data.type)
  )
    return new Response(null, { status: 404, headers });
  return new Response(file.data, {
    headers: { ...headers, "Content-Type": file.data.type },
  });
}
