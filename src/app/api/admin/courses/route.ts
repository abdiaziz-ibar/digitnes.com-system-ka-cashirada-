import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { courseSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const a = await requireAdmin(req, "EDITOR");
  const data = courseSchema.parse(await jsonBody(req));
  const course = await db.course.create({ data });
  await logActivity("COURSE_CREATED", { req, adminId: a.id, courseId: course.id, meta: { title: course.title } });
  return ok({ id: course.id });
});
