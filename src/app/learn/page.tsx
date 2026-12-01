import { db } from "@/lib/db";
import { getStudentSessions, grantUsable } from "@/lib/auth";
import Dashboard from "./dashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "My courses" };

export default async function Learn() {
  const sessions = await getStudentSessions();
  const seen = new Set<string>();
  const grants = sessions.map((s) => s.grant).filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)));
  const prog = grants.length
    ? await db.readingProgress.findMany({ where: { grantId: { in: grants.map((g) => g.id) } }, include: { file: { select: { name: true, courseId: true } } }, orderBy: { updatedAt: "desc" } })
    : [];
  const counts = grants.length ? await db.courseFile.groupBy({ by: ["courseId"], where: { courseId: { in: grants.map((g) => g.courseId) } }, _count: true }) : [];

  const items = grants.map((g) => {
    const mine = prog.filter((p) => p.grantId === g.id);
    const total = counts.find((c) => c.courseId === g.courseId)?._count ?? 0;
    const last = mine[0];
    return {
      token: g.token,
      title: g.course.title,
      description: g.course.description,
      category: g.course.category,
      instructor: g.course.subject,
      total,
      done: mine.filter((p) => p.completed).length,
      lastName: last?.file.name ?? null,
      lastAt: last?.updatedAt.toISOString() ?? null,
      state: grantUsable(g),
      expiresAt: g.expiresAt?.toISOString() ?? null,
      hue: [...g.course.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 5,
    };
  });
  const name = grants[0]?.holderName ?? "";
  return <Dashboard items={items} name={name} />;
}
