import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ownerCopy } from "../../../lib/owner/copy";
import { ownerLocale, type OwnerPageProps } from "../../../lib/owner/pages";
import "./owner.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: OwnerPageProps): Promise<Metadata> {
  const locale = await ownerLocale(params);
  return {
    title: `${ownerCopy[locale].area} · eng.BZ`,
    robots: { index: false, follow: false, noarchive: true },
  };
}

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return children;
}
