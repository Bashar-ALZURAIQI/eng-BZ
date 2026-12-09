import { AdminActivity } from "../../../../../components/admin/activity";
import { adminActivitySchema, adminRead } from "../../../../../lib/admin/data";
import { phrase } from "../../../../../lib/admin/labels";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";

export default async function ActivityPage({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const events = adminActivitySchema.safeParse(
    (await client.rpc("admin_recent_activity")).data,
  );
  return (
    <>
      <header className="admin-heading">
        <h1>{phrase(locale, "Activity", "النشاط", "Etkinlik")}</h1>
      </header>
      <section className="admin-card">
        <AdminActivity
          locale={locale}
          events={events.success ? events.data : null}
        />
      </section>
    </>
  );
}
