"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { locales, isLocale, type Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { isSafeRichLink } from "../content/rich";
import { adminHref } from "./labels";
import {
  attachmentList,
  editDraft,
  editorialKindSchema,
  parseDomainFields,
  slugSchema,
  visibilities,
} from "./editorial";
import { studios, studioVersions, validateStudio, type Studio } from "./studio";

export type AdminResult = {
  state?: "invalid" | "conflict" | "unavailable" | "blocked" | "saved";
};
const epoch = "1970-01-01T00:00:00Z";
const uuid = z.uuid();
const timestamp = z.iso.datetime({ offset: true });

function failure(code?: string): AdminResult {
  if (code === "40001" || code === "23505") return { state: "conflict" };
  if (code === "42501") return { state: "blocked" };
  if (code?.startsWith("22") || code?.startsWith("23") || code === "P0001")
    return { state: "invalid" };
  return { state: "unavailable" };
}

function parseJson(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || raw.length > 220_000) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export async function createEditorial(
  locale: Locale,
  _previous: AdminResult,
  data: FormData,
): Promise<AdminResult> {
  if (!isLocale(locale)) return { state: "blocked" };
  const id = uuid.safeParse(data.get("id"));
  const kind = editorialKindSchema.safeParse(data.get("kind"));
  const slug = slugSchema.safeParse(data.get("slug"));
  if (!id.success || !kind.success || !slug.success)
    return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const result = await owner.client.rpc("admin_edit_record", {
    p_action: "create",
    p_id: id.data,
    p_expected: epoch,
    p_data: { id: id.data, kind: kind.data, slug: slug.data },
  });
  if (result.error) return failure(result.error.code);
  redirect(adminHref(locale, `content/${id.data}`));
}

export async function editEditorial(
  locale: Locale,
  id: string,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  if (!isLocale(locale) || !uuid.safeParse(id).success)
    return { state: "blocked" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const action = z
    .enum([
      "save",
      "review",
      "publish",
      "withdraw",
      "archive",
      "restore",
      "restore_version",
    ])
    .safeParse(form.get("action"));
  const expected = timestamp.safeParse(form.get("expected"));
  if (!action.success || !expected.success) return { state: "invalid" };
  let data = {};
  if (action.data === "save") {
    const raw = z
      .object({
        metadata: z.object({
          visibility: z.enum(visibilities),
          sort: z.number().int().min(-100000).max(100000),
          featured: z.boolean(),
          fields: z.record(z.string(), z.union([z.string(), z.boolean()])),
          attachments: attachmentList.optional(),
        }),
        translations: z.unknown(),
      })
      .safeParse(parseJson(form.get("draft")));
    if (!raw.success) return { state: "invalid" };
    const kindResponse = await owner.client.rpc("admin_record", { p_id: id });
    const kind = z
      .object({ item: z.object({ kind: editorialKindSchema }) })
      .safeParse(kindResponse.data);
    if (!kind.success) return { state: "unavailable" };
    const fields = parseDomainFields(
      kind.data.item.kind,
      raw.data.metadata.fields,
    );
    if (!fields) return { state: "invalid" };
    const parsed = editDraft.safeParse({
      ...raw.data,
      metadata: { ...raw.data.metadata, fields },
    });
    if (!parsed.success) return { state: "invalid" };
    data = parsed.data;
  }
  if (["review", "publish", "restore_version"].includes(action.data)) {
    const revision = z.coerce
      .number()
      .int()
      .positive()
      .max(1000000)
      .safeParse(form.get("revision"));
    const reviewLocale = form.get("language");
    if (
      !revision.success ||
      (action.data === "review" &&
        (typeof reviewLocale !== "string" ||
          !Object.hasOwn(locales, reviewLocale)))
    )
      return { state: "invalid" };
    data = {
      revision: revision.data,
      locale: typeof reviewLocale === "string" ? reviewLocale : null,
    };
  }
  const json = z.json().parse(data);
  const result = await owner.client.rpc("admin_edit_record", {
    p_id: id,
    p_action: action.data,
    p_expected: expected.data,
    p_data: json,
  });
  if (result.error) return failure(result.error.code);
  redirect(`${adminHref(locale, `content/${id}`)}?saved=${action.data}`);
}

const organizationKinds = [
  "university",
  "company",
  "community",
  "research_lab",
  "conference",
  "organization",
] as const;
export async function saveOrganization(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  if (!isLocale(locale)) return { state: "blocked" };
  const parsed = z
    .object({
      id: uuid,
      expected: timestamp,
      slug: slugSchema,
      name: z.string().trim().min(1).max(200),
      kind: z.enum(organizationKinds),
      url: z.string().max(1000),
      location: z.string().max(200),
      verification: z.enum(["unverified", "verified", "source_derived"]),
      visibility: z.enum(visibilities),
    })
    .safeParse(Object.fromEntries(form));
  if (
    !parsed.success ||
    (parsed.data.url &&
      (!parsed.data.url.startsWith("https://") ||
        !isSafeRichLink(parsed.data.url)))
  )
    return { state: "invalid" };
  const authorized = await ownerMutation("aal2");
  if (!authorized) return { state: "blocked" };
  const { id, expected, url, location, ...metadata } = parsed.data;
  const result = await authorized.client.rpc("admin_save_organization", {
    p_id: id,
    p_expected: expected,
    p_data: {
      ...metadata,
      url: url || null,
      location: location || null,
      approved: form.get("approved") === "on",
    },
  });
  if (result.error) return failure(result.error.code);
  redirect(adminHref(locale, "content/organizations"));
}

export async function saveStudio(
  locale: Locale,
  studio: Studio,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  if (!isLocale(locale) || !studios.includes(studio))
    return { state: "blocked" };
  const operation = z
    .enum(["save", "publish", "restore", "baseline"])
    .safeParse(form.get("operation"));
  const source = uuid.safeParse(form.get("source"));
  const live = uuid.safeParse(form.get("live"));
  if (!operation.success || !source.success || !live.success)
    return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const key = studio === "seo" ? "seo" : "appearance";
  let configuration: unknown =
    operation.data === "save" ? parseJson(form.get("config")) : null;
  if (operation.data === "publish" || operation.data === "restore") {
    const details = studioVersions.safeParse(
      (await owner.client.rpc("admin_studio_versions", { p_studio: key })).data,
    );
    if (!details.success) return { state: "unavailable" };
    configuration = details.data.versions.find(
      (version) => version.id === source.data,
    )?.config;
  }
  if (
    operation.data !== "baseline" &&
    !validateStudio(studio, configuration).success
  )
    return { state: "invalid" };
  const result = await owner.client.rpc("admin_studio_change", {
    p_studio: key,
    p_action: operation.data,
    p_source: source.data,
    p_live: live.data,
    p_config: operation.data === "save" ? z.json().parse(configuration) : null,
  });
  if (result.error) return failure(result.error.code);
  redirect(
    `${adminHref(locale, studio)}${operation.data === "save" ? `?revision=${result.data}` : ""}`,
  );
}

export async function setAdminMaintenance(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  if (!isLocale(locale)) return { state: "blocked" };
  const before = z.enum(["true", "false"]).safeParse(form.get("before"));
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  if (!before.success) return { state: "invalid" };
  const result = await owner.client.rpc("admin_set_maintenance", {
    p_before: before.data === "true",
    p_enabled: before.data !== "true",
  });
  if (result.error) return failure(result.error.code);
  redirect(adminHref(locale, "settings"));
}
