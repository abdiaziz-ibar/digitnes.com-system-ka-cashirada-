import { z } from "zod";
import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { checkPassword, hashPassword, passwordIssues, rateLimit } from "@/lib/security";
import { sha256 } from "@/lib/security";
import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "@/lib/auth";

const schema = z.object({ current: z.string().min(1), next: z.string().min(1) });

export const POST = route(async (req) => {
  const a = await requireAdmin(req);
  const rl = await rateLimit(`apw:${a.id}`, 5, 900, 900);
  if (!rl.ok) throw new HttpError(429, "Too many attempts. Try again later.");
  const { current, next } = schema.parse(await jsonBody(req));
  const issue = passwordIssues(next);
  if (issue) throw new HttpError(400, issue);
  const admin = await db.admin.findUnique({ where: { id: a.id } });
  if (!admin || !(await checkPassword(admin.passwordHash, current))) throw new HttpError(400, "Current password is incorrect");
  await db.admin.update({ where: { id: a.id }, data: { passwordHash: await hashPassword(next) } });
  // Sign out every other device.
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  await db.adminSession.deleteMany({ where: { adminId: a.id, tokenHash: { not: token ? sha256(token) : "" } } });
  return ok();
});
