import { createHash } from "node:crypto";
import { createPublicSupabaseClient } from "../../../lib/supabase/server";
import { vaultDeliveryHeaders } from "../../../lib/vault/delivery";

export async function POST(request: Request) {
  const answer = (valid: boolean) =>
    Response.json({ valid }, { headers: vaultDeliveryHeaders });
  const reader = request.body?.getReader();
  if (!reader) return answer(false);
  try {
    let size = 0;
    let data = "";
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 108) {
        await reader.cancel();
        return answer(false);
      }
      data += decoder.decode(value, { stream: true });
    }
    const input = data.match(/^([A-Za-z0-9_-]{43})\.([a-f0-9]{64})$/);
    if (!input) return answer(false);
    const result = await createPublicSupabaseClient().rpc("cv_verify_pdf", {
      p_hash: createHash("sha256").update(input[1]).digest("hex"),
      p_checksum: input[2],
    });
    return answer(!result.error && result.data === true);
  } catch {
    return answer(false);
  }
}
