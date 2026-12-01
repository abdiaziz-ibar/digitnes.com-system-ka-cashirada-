import { db } from "@/lib/db";
import { route, ok } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { removeKey } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ id: string }> };

/** Remove one uploaded archive together with every lesson file that came from it. */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "EDITOR");
  const { id } = await params;
  const u = await db.zipUpload.findUnique({ where: { id }, include: { files: { select: { storageKey: true, previewKey: true } } } });
  if (!u) throw new HttpError(404, "Upload not found");
  if (u.status === "PROCESSING") throw new HttpError(409, "This upload is still being processed");
  await db.zipUpload.delete({ where: { id } }); // cascades to its CourseFile rows
  for (const f of u.files) { await removeKey(f.storageKey); await removeKey(f.previewKey); }
  await removeKey(u.storageKey);
  await logActivity("COURSE_UPDATED", { req, adminId: a.id, courseId: u.courseId, meta: { removedUpload: u.originalName, files: u.files.length } });
  return ok();
});

export const GET =route<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const { id } = await params;
  const u = await db.zipUpload.findUnique({ where: { id } });
  if (!u) throw new HttpError(404, "Upload not found");
  return ok({ status: u.status, error: u.error, fileCount: u.fileCount, skipped: u.skippedCount, scan: u.scanResult });
});
