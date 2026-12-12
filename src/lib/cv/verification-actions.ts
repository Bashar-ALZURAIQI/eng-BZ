"use server";

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { ownerMutation } from "../owner/authorization";

export async function changeCvVerification(
  asset: string,
  _previous: { state?: "saved" | "blocked"; code?: string },
  form: FormData,
): Promise<{ state?: "saved" | "blocked"; code?: string }> {
  const action = form.get("action");
  if (
    !z.uuid().safeParse(asset).success ||
    (action !== "enable" && action !== "disable")
  )
    return { state: "blocked" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const code =
    action === "enable" ? randomBytes(32).toString("base64url") : undefined;
  const result = await owner.client.rpc("cv_change_verification", {
    p_asset: asset,
    ...(code && { p_hash: createHash("sha256").update(code).digest("hex") }),
  });
  return result.error ? { state: "blocked" } : { state: "saved", code };
}
