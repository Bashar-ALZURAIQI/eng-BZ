import { NextResponse } from "next/server";
import { readOwnerAccess } from "../../../../lib/owner/authorization";
import { privateCache } from "../../../../lib/owner/policy";

export const dynamic = "force-dynamic";

export async function GET() {
  const { status } = await readOwnerAccess();
  const code =
    status === "aal2"
      ? 200
      : status === "unavailable"
        ? 503
        : status === "denied" || status === "aal1"
          ? 403
          : 401;
  return NextResponse.json(
    {
      status:
        status === "aal2"
          ? "verified"
          : status === "aal1"
            ? "mfa_required"
            : status === "expired"
              ? "signed_out"
              : status,
    },
    { status: code, headers: { "Cache-Control": privateCache } },
  );
}
