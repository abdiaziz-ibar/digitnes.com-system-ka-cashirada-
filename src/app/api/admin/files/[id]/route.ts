import { db } from "@/lib/db";
import { route, ok } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { removeKey } from "@/lib/storage";
import { serveStored } from "@/lib/serve";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ id: string }> };

/** Admin preview of a stored file (inline, authenticated). */
export const GET = route<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const { id } = await params;
  const f = await db.courseFile.findUnique({ where: { id } });
  if (!f) throw new HttpError(404, "File not found");
  if (f.kind === "DOCX" || f.kind === "PPTX") {
    if (!f.previewKey) throw new HttpError(404, "No preview available for this file type on this server");
    return serveStored(req, f.previewKey, "application/pdf");
  }
  return serveStored(req, f.storageKey, f.mime);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "EDITOR");
  const { id } = await params;
  const f = await db.courseFile.findUnique({ where: { id } });
  if (!f) throw new HttpError(404, "File not found");
  await db.courseFile.delete({ where: { id } });
  await removeKey(f.storageKey);
  await removeKey(f.previewKey);
  await logActivity("COURSE_UPDATED", { req, adminId: a.id, courseId: f.courseId, meta: { removedFile: f.path } });
  return ok();
});
