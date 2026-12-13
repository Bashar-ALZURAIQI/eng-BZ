import { redirect } from "next/navigation";
import { ownerLocale, type OwnerPageProps } from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";

export default async function LegacySecurityPage({
  params,
  searchParams,
}: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { notice } = await searchParams;
  const suffix =
    notice === "verified" || notice === "changed" || notice === "revoked"
      ? "?notice=" + notice
      : "";
  redirect(ownerPath(locale, "security") + suffix);
}
