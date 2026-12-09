"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Gives review and owner workspaces their own navigation and viewport.
 */
export function ReviewChromeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (/^\/(?:en|ar|tr)\/(?:design-review|owner\/admin)(?:\/|$)/.test(pathname))
    return null;
  return <>{children}</>;
}
