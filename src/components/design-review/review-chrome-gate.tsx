"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Hides the public header and footer around development-only review routes so
 * the concept previews can own the full viewport.
 */
export function ReviewChromeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (/\/design-review(?:\/|$)/.test(pathname)) return null;
  return <>{children}</>;
}
