import "server-only";

import { z } from "zod";
import type { adminRead } from "../admin/data";

type AdminClient = Awaited<ReturnType<typeof adminRead>>["client"];

const bytes = z.number().int().nonnegative();

export const vaultUsageSchema = z.object({
  bytes,
  files: z.number().int().nonnegative(),
  softBytes: bytes,
  hardBytes: bytes,
  softFiles: z.number().int().nonnegative(),
  hardFiles: z.number().int().nonnegative(),
  storageBytes: bytes,
  storageFiles: z.number().int().nonnegative(),
  pendingBytes: bytes,
  pendingFiles: z.number().int().nonnegative(),
  orphanBytes: bytes,
  orphanFiles: z.number().int().nonnegative(),
  budgetBytes: bytes,
  budgetFiles: z.number().int().nonnegative(),
  derivativeBytes: bytes,
  derivativeBudget: bytes,
  buckets: z.array(
    z.object({
      bucket: z.enum([
        "eng-bz-originals",
        "eng-bz-portraits",
        "eng-bz-public-media",
        "eng-bz-private-exports",
        "eng-bz-shared-documents",
      ]),
      bytes,
      files: z.number().int().nonnegative(),
    }),
  ),
});
export type VaultUsage = z.infer<typeof vaultUsageSchema>;

export const vaultRecordSchema = z.object({
  id: z.uuid(),
  filename: z.string().nullable(),
  kind: z.enum(["image", "document", "portrait"]),
  mimeType: z.string(),
  byteSize: bytes,
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  status: z.enum(["draft", "approved", "archived", "withdrawn"]),
  visibility: z.string(),
  validationState: z.enum([
    "pending",
    "validated",
    "rejected",
    "deletion_pending",
  ]),
  scanState: z.enum(["not_scanned", "unavailable", "scanned_clean"]),
  isOriginal: z.boolean(),
  approvedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  attachments: z.number().int().nonnegative(),
  documents: z.number().int().nonnegative(),
});
export type VaultRecord = z.infer<typeof vaultRecordSchema>;

export const vaultListSchema = z.object({
  total: z.number().int().nonnegative(),
  records: z.array(vaultRecordSchema),
});
export type VaultList = z.infer<typeof vaultListSchema>;

export const vaultDetailsSchema = z.object({
  asset: vaultRecordSchema.omit({ attachments: true, documents: true }).extend({
    checksumSha256: z.string().nullable(),
    derivativeOf: z.uuid().nullable(),
    derivativePreset: z.string().nullable(),
  }),
  translations: z.array(
    z.object({
      locale: z.enum(["en", "ar", "tr"]),
      altText: z.string().nullable(),
      caption: z.string().nullable(),
    }),
  ),
  dependencies: z.object({
    content: z.number().int().nonnegative(),
    documents: z.number().int().nonnegative(),
    shares: z.number().int().nonnegative(),
    portraitOriginal: z.number().int().nonnegative(),
    portraitDerivative: z.number().int().nonnegative(),
  }),
});
export type VaultDetails = z.infer<typeof vaultDetailsSchema>;

export async function readVaultUsage(client: AdminClient) {
  const result = await client.rpc("admin_vault_usage");
  if (result.error) return null;
  const parsed = vaultUsageSchema.safeParse(result.data);
  return parsed.success ? parsed.data : null;
}

export async function readVaultList(
  client: AdminClient,
  input: {
    query: string;
    kind: string;
    status: string;
    validation: string;
    sort: string;
    offset: number;
  },
) {
  const result = await client.rpc("admin_vault_list", {
    p_query: input.query,
    p_kind: input.kind,
    p_status: input.status,
    p_validation: input.validation,
    p_sort: input.sort,
    p_offset: input.offset,
    p_limit: 20,
  });
  if (result.error) return null;
  const parsed = vaultListSchema.safeParse(result.data);
  return parsed.success ? parsed.data : null;
}

export async function readVaultDetails(client: AdminClient, id: string) {
  const result = await client.rpc("admin_vault_details", { p_id: id });
  if (result.error || result.data === null) return null;
  const parsed = vaultDetailsSchema.safeParse(result.data);
  return parsed.success ? parsed.data : null;
}
