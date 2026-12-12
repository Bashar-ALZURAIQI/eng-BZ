"use server";

import { headers } from "next/headers";
import { createPublicSupabaseClient } from "../supabase/server";
import { inquiry, signInquiry } from "./contact";
import type { Locale } from "../locales";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { contactTransport } from "./contact-delivery";
import { trustedMutation } from "../owner/policy";
import { resolveSiteOrigin } from "../seo/seo";

export type ContactState = {
  state?: "accepted" | "invalid" | "limited" | "unavailable";
};

export async function submitInquiry(
  locale: Locale,
  _previous: ContactState,
  form: FormData,
): Promise<ContactState> {
  const request = await headers();
  if (!trustedMutation(request, resolveSiteOrigin()))
    return { state: "invalid" };
  if (form.get("website")) return { state: "invalid" };
  const value = inquiry.safeParse({
    id: form.get("requestId"),
    locale,
    category: form.get("category"),
    name: form.get("name"),
    email: form.get("email"),
    subject: form.get("subject"),
    body: form.get("message"),
  });
  if (!value.success) return { state: "invalid" };
  const key = process.env.ENG_BZ_CONTACT_INTAKE_KEY;
  if (!key || !/^[a-f0-9]{64}$/.test(key)) return { state: "unavailable" };
  const { id, category, name, email, subject, body } = value.data;
  const issued = Math.floor(Date.now() / 1000);
  try {
    const client = createPublicSupabaseClient();
    const { data, error } = await client.rpc("contact_accept", {
      p_id: id,
      p_locale: locale,
      p_category: category,
      p_name: name,
      p_email: email,
      p_subject: subject,
      p_body: body,
      p_issued: issued,
      p_proof: signInquiry(key, value.data, issued),
    });
    if (error?.code === "54000") return { state: "limited" };
    if (data !== true || error) return { state: "unavailable" };
    const destination = z.email().safeParse(process.env.ENG_BZ_CONTACT_NOTIFY);
    const transport = destination.success ? contactTransport() : null;
    if (destination.success && transport) {
      try {
        const proof = createHmac("sha256", Buffer.from(key, "hex"))
          .update(`contact.notice.v1:${id}`)
          .digest("hex");
        const claim = await client.rpc("contact_notification_claim", {
          p_id: id,
          p_proof: proof,
        });
        if (claim.data === true && !claim.error)
          await transport.send(
            {
              to: destination.data,
              subject: "New eng.BZ inquiry",
              body: "A new inquiry is available in the protected Contact Center.",
            },
            `notice-${id}`,
          );
      } catch {
        // Inbox receipt remains valid if the optional notification is unavailable.
      }
    }
    return { state: "accepted" };
  } catch {
    return { state: "unavailable" };
  }
}
