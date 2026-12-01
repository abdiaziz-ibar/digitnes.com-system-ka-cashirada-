import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHead } from "@/components/admin-shell";
import type { GrantRow } from "@/components/grants";
import CourseDetail from "./course-detail";

export const metadata = { title: "Course" };

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.course.findUnique({
    where: { id },
    include: {
      files: { orderBy: { sortOrder: "asc" } },
      uploads: { orderBy: { createdAt: "desc" } },
      grants: { orderBy: { createdAt: "desc" }, include: { _count: { select: { sessions: true } } } },
    },
  });
  if (!c) notFound();

  const opens = await db.activityLog.groupBy({ by: ["grantId"], where: { courseId: id, type: "FILE_OPENED" }, _count: true, _max: { createdAt: true } });
  const lastSeen = await db.studentSession.groupBy({ by: ["grantId"], where: { grant: { courseId: id } }, _max: { lastSeenAt: true } });

  const grants: GrantRow[] = c.grants.map((g) => ({
    id: g.id, token: g.token, holderName: g.holderName, contact: g.contact, courseId: c.id, courseTitle: c.title,
    enabled: g.enabled, revokedAt: g.revokedAt?.toISOString() ?? null, expiresAt: g.expiresAt?.toISOString() ?? null, createdAt: g.createdAt.toISOString(),
    opens: opens.find((o) => o.grantId === g.id)?._count ?? 0,
    lastSeen: (lastSeen.find((s) => s.grantId === g.id)?._max.lastSeenAt ?? opens.find((o) => o.grantId === g.id)?._max.createdAt)?.toISOString() ?? null,
    sessions: g._count.sessions,
  }));

  return (
    <>
      <PageHead title={c.title} sub={`${c.category}${c.subject ? ` · ${c.subject}` : ""}`} />
      <CourseDetail
        course={{ id: c.id, title: c.title, description: c.description, category: c.category, subject: c.subject, status: c.status }}
        files={c.files.map((f) => ({ id: f.id, uploadId: f.uploadId, path: f.path, kind: f.kind, size: Number(f.sizeBytes), hasPreview: f.kind === "PPTX" || f.ext === "doc" ? !!f.previewKey : true }))}
        uploads={c.uploads.map((u) => ({ id: u.id, name: u.originalName, status: u.status, error: u.error, size: Number(u.sizeBytes), files: u.fileCount, skipped: u.skippedCount, scan: u.scanResult, at: u.createdAt.toISOString() }))}
        grants={grants}
      />
    </>
  );
}
