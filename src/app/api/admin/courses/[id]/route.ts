import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { removeKey } from "@/lib/storage";
import { patchCourseSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "EDITOR");
  const { id } = await params;
  const data = patchCourseSchema.parse(await jsonBody(req));
  if (data.status === "PUBLISHED") {
    const n = await db.courseFile.count({ where: { courseId: id } });
    if (!n) throw new HttpError(400, "Upload a ZIP before publishing this course");
  }
  const c = await db.course.update({ where: { id }, data }).catch(() => null);
  if (!c) throw new HttpError(404, "Course not found");
  await logActivity("COURSE_UPDATED", { req, adminId: a.id, courseId: id, meta: data });
  return ok();
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "ADMIN");
  const { id } = await params;
  const course = await db.course.findUnique({ where: { id }, include: { files: { select: { storageKey: true, previewKey: true } }, uploads: { select: { storageKey: true } } } });
  if (!course) throw new HttpError(404, "Course not found");
  await db.course.delete({ where: { id } });
  for (const f of course.files) { await removeKey(f.storageKey); await removeKey(f.previewKey); }
  for (const u of course.uploads) await removeKey(u.storageKey);
  await logActivity("COURSE_DELETED", { req, adminId: a.id, meta: { title: course.title } });
  return ok();
});
