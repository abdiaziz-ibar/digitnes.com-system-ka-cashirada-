import { z } from "zod";
import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, createAdminSession } from "@/lib/auth";
import { burnVerify, checkPassword, rateLimit, rateReset } from "@/lib/security";
import { clientIp, sameOrigin } from "@/lib/request";
import { logActivity } from "@/lib/activity";

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) });

export const POST = route(async (req) => {
  if (!sameOrigin(req)) throw new HttpError(403, "Cross-site request blocked");
  const { email, password } = schema.parse(await jsonBody(req));
  const ip = clientIp(req.headers);

  const rl = await Promise.all([rateLimit(`alogin:ip:${ip}`, 20, 900, 900), rateLimit(`alogin:em:${email}`, 8, 900, 900)]);
  const blocked = rl.find((r) => !r.ok);
  if (blocked && !blocked.ok) throw new HttpError(429, `Too many attempts. Try again in ${Math.ceil(blocked.retryAfter / 60)} min.`);

  const admin = await db.admin.findUnique({ where: { email } });
  const good = admin && !admin.disabled ? await checkPassword(admin.passwordHash, password) : (await burnVerify(password), false);
  if (!good || !admin) {
    await logActivity("ADMIN_LOGIN_FAILED", { req, meta: { email } });
    throw new HttpError(401, "Email or password is incorrect");
  }
  await rateReset(`alogin:em:${email}`);
  await createAdminSession(admin.id, ip, req.headers.get("user-agent"));
  await db.admin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  await logActivity("ADMIN_LOGIN", { req, adminId: admin.id });
  return ok();
});
