import { z } from "zod";
import { publishedDataEnabled } from "../../../../lib/supabase/publication";
import { createPublicSupabaseClient } from "../../../../lib/supabase/server";

const attachmentShape = z.object({
  bucket: z.enum(["eng-bz-shared-documents", "eng-bz-public-media"]),
  object_path: z.string().min(1).max(512),
  mime_type: z.string(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  });
  const missing = () => new Response(null, { status: 404, headers });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success || !publishedDataEnabled()) return missing();

  try {
    const client = createPublicSupabaseClient();
    const { data, error } = await client
      .rpc("approved_attachment_path", { p_id: id.data })
      .maybeSingle();
    const attachment = attachmentShape.safeParse(data);
    if (!attachment.success || error) return missing();
    const { bucket, object_path: path, mime_type: mime } = attachment.data;
    const isDocument =
      bucket === "eng-bz-shared-documents" && mime === "application/pdf";
    const isImage =
      bucket === "eng-bz-public-media" &&
      /^image\/(avif|jpeg|png|webp)$/.test(mime);
    if (!isDocument && !isImage) return missing();
    const { data: file, error: storageError } = await client.storage
      .from(bucket)
      .download(path);
    if (!file || storageError || file.type !== mime) return missing();

    headers.set("Content-Type", mime);
    if (isDocument)
      headers.set("Content-Disposition", 'attachment; filename="document.pdf"');
    return new Response(file, { headers });
  } catch {
    return missing();
  }
}
