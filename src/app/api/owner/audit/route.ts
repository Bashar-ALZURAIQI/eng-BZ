import { auditFilters, auditPage } from "../../../../lib/admin/audit";
import { auditCsv } from "../../../../lib/admin/audit-csv";
import { readOwnerAccess } from "../../../../lib/owner/authorization";
import { privateCache } from "../../../../lib/owner/policy";

const headers = {
  "Cache-Control": privateCache,
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(request: Request) {
  const access = await readOwnerAccess();
  if (access.status !== "aal2")
    return new Response(null, { status: 403, headers });
  const search = new URL(request.url).searchParams;
  const filters = auditFilters((key) => search.get(key));
  if (filters.p_from && filters.p_through && filters.p_from > filters.p_through)
    return new Response(null, { status: 400, headers });
  const result = await access.client.rpc("admin_audit_page", filters);
  const page = auditPage.safeParse(result.data);
  if (result.error || !page.success)
    return new Response(null, { status: 503, headers });
  const { total, page: number, events } = page.data;
  if (search.get("format") === "csv") {
    return new Response(auditCsv(events), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="eng-bz-audit.csv"',
      },
    });
  }
  return Response.json(
    { total, page: number, events },
    {
      headers: {
        ...headers,
        "Content-Disposition": 'attachment; filename="eng-bz-audit.json"',
      },
    },
  );
}
