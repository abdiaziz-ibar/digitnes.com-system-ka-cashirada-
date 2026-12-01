import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getStudentSessions, grantUsable } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import Reader from "./reader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reading" };

export default async function ReaderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sessions = await getStudentSessions();
  const s = sessions.find((x) => x.grant.token === token);
  if (!s || grantUsable(s.grant) !== "ok") redirect(`/a/${token}`);

  const [files, progress, settings] = await Promise.all([
    db.courseFile.findMany({ where: { courseId: s.grant.courseId }, orderBy: { sortOrder: "asc" }, select: { id: true, uploadId: true, path: true, name: true, kind: true, sizeBytes: true, previewKey: true, ext: true } }),
    db.readingProgress.findMany({ where: { grantId: s.grant.id }, orderBy: { updatedAt: "desc" } }),
    getSettings(),
  ]);

  // When a course has material from several archives, keep each archive in its own top-level folder.
  const uploadIds = [...new Set(files.map((f) => f.uploadId))];
  const names = uploadIds.length > 1 ? new Map((await db.zipUpload.findMany({ where: { id: { in: uploadIds } }, select: { id: true, originalName: true } })).map((u) => [u.id, u.originalName.replace(/\.(zip|rar)$/i, "")])) : null;

  return (
    <Reader
      token={token}
      courseTitle={s.grant.course.title}
      holder={s.grant.holderName}
      sessionTag={s.id.slice(-6).toUpperCase()}
      settings={{ watermark: settings.watermark, blockRightClick: settings.blockRightClick }}
      files={files.map((f) => ({ id: f.id, path: names ? `${names.get(f.uploadId) ?? "Other"}/${f.path}` : f.path, name: f.name, kind: f.kind, size: Number(f.sizeBytes), noPreview: (f.kind === "PPTX" || f.ext === "doc") && !f.previewKey }))}
      progress={progress.map((p) => ({ fileId: p.fileId, position: p.position, page: p.page, completed: p.completed, at: p.updatedAt.toISOString() }))}
    />
  );
}
