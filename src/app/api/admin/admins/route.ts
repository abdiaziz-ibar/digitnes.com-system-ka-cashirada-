import { z } from "zod";
import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { hashPassword, passwordIssues } from "@/lib/security";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(2).max(100),
  password: z.string().min(1),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
});

export const POST = route(async (req) => {
  await requireAdmin(req, "OWNER");
  const d = schema.parse(await jsonBody(req));
  const issue = passwordIssues(d.password);
  if (issue) throw new HttpError(400, issue);
  if (await db.admin.findUnique({ where: { email: d.email } })) throw new HttpError(409, "An administrator with this email already exists");
  await db.admin.create({ data: { email: d.email, name: d.name, role: d.role, passwordHash: await hashPassword(d.password) } });
  return ok();
});

const patch = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]).optional(),
  disabled: z.boolean().optional(),
  newPassword: z.string().optional(),
});

export const PATCH = route(async (req) => {
  const me = await requireAdmin(req, "OWNER");
  const d = patch.parse(await jsonBody(req));
  const self = d.id === me.id;
  const target = await db.admin.findUnique({ where: { id: d.id } });
  if (!target) throw new HttpError(404, "Administrator not found");
  if ((target.role === "OWNER" || self) && (d.role !== undefined || d.disabled !== undefined)) throw new HttpError(400, "The owner's role and status can't be changed");

  const data: Record<string, unknown> = {};
  if (d.name !== undefined) data.name = d.name;
  if (d.email !== undefined && d.email !== target.email) {
    if (await db.admin.findUnique({ where: { email: d.email } })) throw new HttpError(409, "That email is already used by another administrator");
    data.email = d.email;
  }
  if (d.role !== undefined) data.role = d.role;
  if (d.disabled !== undefined) data.disabled = d.disabled;
  if (d.newPassword) {
    const issue = passwordIssues(d.newPassword);
    if (issue) throw new HttpError(400, issue);
    data.passwordHash = await hashPassword(d.newPassword);
  }
  await db.admin.update({ where: { id: d.id }, data });
  if (d.disabled || d.newPassword) {
    // Force sign-out everywhere except the owner's own current session.
    await db.adminSession.deleteMany({ where: self ? { adminId: d.id, NOT: { id: me.sessionId } } : { adminId: d.id } });
  }
  return ok();
});
