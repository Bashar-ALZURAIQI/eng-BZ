"use server";

import { revalidatePath } from "next/cache";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { ownerMutation } from "../owner/authorization";
import type { Locale } from "../locales";
import { inquiryCategories } from "../integrations/contact";
import type { AdminResult } from "./actions";
import {
  contactTransport,
  emailMessage,
} from "../integrations/contact-delivery";

export async function deliverContactReply(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      message: z.uuid(),
      id: z.uuid(),
      mode: z.enum(["send", "retry"]),
      subject: emailMessage.shape.subject.optional(),
      body: emailMessage.shape.body.optional(),
    })
    .safeParse({
      message: form.get("message"),
      id: form.get("replyId"),
      mode: form.get("mode"),
      subject: form.get("subject") ?? undefined,
      body: form.get("body") ?? undefined,
    });
  if (
    !input.success ||
    (input.data.mode === "send" && (!input.data.subject || !input.data.body))
  )
    return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const transport = contactTransport();
  const key = process.env.ENG_BZ_CONTACT_INTAKE_KEY;
  if (!transport || !key || !/^[a-f0-9]{64}$/.test(key))
    return { state: "unavailable" };
  const { message, id, mode, subject, body } = input.data;
  const claimed = await owner.client.rpc("contact_reply_claim", {
    p_message: message,
    p_id: id,
    p_retry: mode === "retry",
    ...(subject ? { p_subject: subject } : {}),
    ...(body ? { p_body: body } : {}),
  });
  const envelope = emailMessage
    .extend({ attempt: z.uuid() })
    .safeParse(claimed.data);
  if (claimed.error || !envelope.success) return { state: "conflict" };
  const result = await transport.send(envelope.data, id);
  const proof = createHmac("sha256", Buffer.from(key, "hex"))
    .update(
      `contact.reply.v1:${id}:${envelope.data.attempt}:${result.status}:${result.reference ?? ""}`,
    )
    .digest("hex");
  const done = await owner.client.rpc("contact_reply_finish", {
    p_id: id,
    p_attempt: envelope.data.attempt,
    p_status: result.status,
    p_proof: proof,
    ...(result.reference ? { p_provider_ref: result.reference } : {}),
  });
  revalidatePath(`/${locale}/owner/admin/contact`);
  if (
    done.error ||
    done.data !== true ||
    result.status === "unknown" ||
    result.status === "failed"
  )
    return { state: "unavailable" };
  return { state: "saved" };
}

export async function manageInquiry(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      id: z.uuid(),
      action: z.enum([
        "read",
        "unread",
        "archive",
        "restore",
        "categorize",
        "spam",
      ]),
      category: z.enum(inquiryCategories).optional(),
    })
    .safeParse({
      id: form.get("id"),
      action: form.get("action"),
      category: form.get("category") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { id, action, category } = input.data;
  const result = await owner.client.rpc("contact_manage", {
    p_id: id,
    p_action: action,
    ...(category ? { p_category: category } : {}),
  });
  if (result.error || result.data !== true) return { state: "conflict" };
  revalidatePath(`/${locale}/owner/admin/contact`);
  return { state: "saved" };
}

export async function saveInquiryWorkflow(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      id: z.uuid(),
      expected: z.uuid(),
      priority: z.enum(["low", "normal", "high"]),
      date: z.iso.date().nullable(),
      note: z.string().trim().max(2000),
    })
    .safeParse({
      id: form.get("id"),
      expected: form.get("expected"),
      priority: form.get("priority"),
      date: form.get("followUp") || null,
      note: form.get("note"),
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { id, expected, priority, date, note } = input.data;
  const result = await owner.client.rpc("contact_owner_workflow", {
    p_id: id,
    p_expected: expected,
    p_priority: priority,
    ...(date ? { p_follow_up_on: date } : {}),
    p_internal_note: note,
  });
  if (result.error)
    return { state: result.error.code === "42501" ? "blocked" : "invalid" };
  if (!result.data) return { state: "conflict" };
  revalidatePath(`/${locale}/owner/admin/contact`);
  return { state: "saved" };
}
