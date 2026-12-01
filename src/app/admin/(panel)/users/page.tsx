import { db } from "@/lib/db";
import { PageHead } from "@/components/admin-shell";
import { GrantsTable, type GrantRow } from "@/components/grants";

export const metadata = { title: "Users and access" };

export default async function Users() {
  const [grants, courses, opens, seen] = await Promise.all([
    db.accessGrant.findMany({ orderBy: { createdAt: "desc" }, include: { course: { select: { title: true } }, _count: { select: { sessions: true } } } }),
    db.course.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.activityLog.groupBy({ by: ["grantId"], where: { type: "FILE_OPENED", grantId: { not: null } }, _count: true, _max: { createdAt: true } }),
    db.studentSession.groupBy({ by: ["grantId"], _max: { lastSeenAt: true } }),
  ]);
  const rows: GrantRow[] = grants.map((g) => {
    const o = opens.find((x) => x.grantId === g.id);
    const s = seen.find((x) => x.grantId === g.id)?._max.lastSeenAt ?? o?._max.createdAt ?? null;
    return {
      id: g.id, token: g.token, holderName: g.holderName, contact: g.contact, courseId: g.courseId, courseTitle: g.course.title,
      enabled: g.enabled, revokedAt: g.revokedAt?.toISOString() ?? null, expiresAt: g.expiresAt?.toISOString() ?? null, createdAt: g.createdAt.toISOString(),
      opens: o?._count ?? 0, lastSeen: s?.toISOString() ?? null, sessions: g._count.sessions,
    };
  });
  return (
    <>
      <PageHead title="Users and access" sub="Everyone you've sent a QR code and password to." />
      <GrantsTable rows={rows} courses={courses} />
    </>
  );
}
