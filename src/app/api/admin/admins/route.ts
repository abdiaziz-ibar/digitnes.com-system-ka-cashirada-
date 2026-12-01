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

const patch = z.object({ id: z.string(), role: z.enum(["ADMIN", "EDITOR", "VIEWER"]).optional(), disabled: z.boolean().optional() });

export const PATCH = route(async (req) => {
  const me = await requireAdmin(req, "OWNER");
  const d = patch.parse(await jsonBody(req));
  if (d.id === me.id) throw new HttpError(400, "You can't change your own account here");
  const target = await db.admin.findUnique({ where: { id: d.id } });
  if (!target || target.role === "OWNER") throw new HttpError(404, "Administrator not found");
  await db.admin.update({ where: { id: d.id }, data: { role: d.role, disabled: d.disabled } });
  if (d.disabled) await db.adminSession.deleteMany({ where: { adminId: d.id } });
  return ok();
});
