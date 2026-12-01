import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { generatePassword, hashPassword, randomToken } from "@/lib/security";
import { grantPatchSchema } from "@/lib/schemas";
import { logActivity } from "@/lib/activity";
import { env } from "@/lib/env";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "EDITOR");
  const { id } = await params;
  const d = grantPatchSchema.parse(await jsonBody(req));
  const g = await db.accessGrant.findUnique({ where: { id } });
  if (!g) throw new HttpError(404, "Access not found");

  const data: Record<string, unknown> = {};
  const out: Record<string, unknown> = {};
  if (d.holderName !== undefined) data.holderName = d.holderName;
  if (d.contact !== undefined) data.contact = d.contact || null;
  if (d.enabled !== undefined) data.enabled = d.enabled;
  if (d.expiresAt !== undefined) data.expiresAt = d.expiresAt ? new Date(`${d.expiresAt}T23:59:59Z`) : null;
  if (d.revoke) { data.revokedAt = new Date(); data.enabled = false; }
  if (d.revoke === false) data.revokedAt = null;
  if (d.newPassword !== undefined || d.regenerateToken) {
    // Changing the password (or QR) invalidates every active student session for this grant.
    await db.studentSession.deleteMany({ where: { grantId: id } });
  }
  if (d.newPassword !== undefined) { data.passwordHash = await hashPassword(d.newPassword); out.password = d.newPassword; }
  if (d.regenerateToken) {
    const t = randomToken(12);
    data.token = t;
    out.url = `${env.appUrl}/a/${t}`;
  }
  await db.accessGrant.update({ where: { id }, data });
  await logActivity(d.revoke ? "GRANT_REVOKED" : "GRANT_UPDATED", { req, adminId: a.id, grantId: id, courseId: g.courseId, meta: { fields: Object.keys(d) } });
  return ok(out);
});

/** "Reset password" helper: generate a fresh random password and return it once. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "EDITOR");
  const { id } = await params;
  const g = await db.accessGrant.findUnique({ where: { id } });
  if (!g) throw new HttpError(404, "Access not found");
  const password = generatePassword(10);
  await db.accessGrant.update({ where: { id }, data: { passwordHash: await hashPassword(password) } });
  await db.studentSession.deleteMany({ where: { grantId: id } });
  await logActivity("GRANT_UPDATED", { req, adminId: a.id, grantId: id, courseId: g.courseId, meta: { fields: ["password"] } });
  return ok({ password });
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "ADMIN");
  const { id } = await params;
  const g = await db.accessGrant.findUnique({ where: { id } });
  if (!g) throw new HttpError(404, "Access not found");
  await db.accessGrant.delete({ where: { id } });
  await logActivity("GRANT_REVOKED", { req, adminId: a.id, courseId: g.courseId, meta: { deleted: g.holderName } });
  return ok();
});
