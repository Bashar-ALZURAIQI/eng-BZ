"use server";

import { headers } from "next/headers";
import { createPublicSupabaseClient } from "../supabase/server";
import { inquiry, signInquiry } from "./contact";
import type { Locale } from "../locales";

export type ContactState = {
  state?: "accepted" | "invalid" | "limited" | "unavailable";
};

export async function submitInquiry(
  locale: Locale,
  _previous: ContactState,
  form: FormData,
): Promise<ContactState> {
  const request = await headers();
  if (request.get("sec-fetch-site") !== "same-origin" || !request.get("origin"))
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
    const { data, error } = await createPublicSupabaseClient().rpc(
      "contact_accept",
      {
        p_id: id,
        p_locale: locale,
        p_category: category,
        p_name: name,
        p_email: email,
        p_subject: subject,
        p_body: body,
        p_issued: issued,
        p_proof: signInquiry(key, value.data, issued),
      },
    );
    if (error?.code === "54000") return { state: "limited" };
    return { state: data === true && !error ? "accepted" : "unavailable" };
  } catch {
    return { state: "unavailable" };
  }
}
