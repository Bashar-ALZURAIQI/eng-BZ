import { z } from "zod";
import { createPublicSupabaseClient } from "../../../../lib/supabase/server";
import { publishedDataEnabled } from "../../../../lib/supabase/publication";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (!publishedDataEnabled())
    return new Response(null, { status: 404, headers });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404, headers });
  try {
    const client = createPublicSupabaseClient();
    const path = await client.rpc("approved_image_path", { p_id: id.data });
    if (!path.data || path.error)
      return new Response(null, { status: 404, headers });
    const file = await client.storage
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
  } catch {
    return new Response(null, { status: 404, headers });
  }
}
