import "server-only";

import { z } from "zod";
import { requireOwnerPage } from "../owner/pages";
import type { Locale } from "../locales";

export const adminRead = (locale: Locale) => requireOwnerPage(locale, "aal2");

export const adminActivitySchema = z.array(
  z.object({
    id: z.uuid(),
    action: z.string(),
    entity_type: z.string(),
    entity_id: z.uuid().nullable(),
    created_at: z.iso.datetime({ offset: true }),
    actor: z.string().nullable(),
  }),
);

const count = z.number().int().nonnegative();
export const adminMetricsSchema = z.object({
  total: count,
  published: count,
  drafts: count,
  translations: count,
  pendingReview: count,
  ready: count,
  projects: count,
  credentials: count,
  research: count,
});
