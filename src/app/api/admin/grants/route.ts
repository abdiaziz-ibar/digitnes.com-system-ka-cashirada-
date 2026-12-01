import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { generatePassword, hashPassword, randomToken } from "@/lib/security";
import { grantCreateSchema } from "@/lib/schemas";
import { logActivity } from "@/lib/activity";
import { env } from "@/lib/env";

export const POST = route(async (req) => {
  const a = await requireAdmin(req, "EDITOR");
  const d = grantCreateSchema.parse(await jsonBody(req));
  const course = await db.course.findUnique({ where: { id: d.courseId } });
  if (!course) throw new HttpError(404, "Course not found");
  const password = d.password ?? generatePassword(10);
  const token = randomToken(12);
  const g = await db.accessGrant.create({
    data: {
      token,
      courseId: d.courseId,
      holderName: d.holderName,
      contact: d.contact || null,
      passwordHash: await hashPassword(password),
      expiresAt: d.expiresAt ? new Date(d.expiresAt.length === 10 ? `${d.expiresAt}T23:59:59Z` : d.expiresAt) : null,
      createdById: a.id,
    },
  });
  await logActivity("GRANT_CREATED", { req, adminId: a.id, courseId: d.courseId, grantId: g.id, meta: { holder: d.holderName } });
  // The plaintext password is returned exactly once; only its hash is stored.
  return ok({ id: g.id, password, url: `${env.appUrl}/a/${token}` });
});
