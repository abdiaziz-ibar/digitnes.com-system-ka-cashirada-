import { z } from "zod";
import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, addStudentSession, grantUsable } from "@/lib/auth";
import { burnVerify, checkPassword, rateLimit, rateReset } from "@/lib/security";
import { clientIp, sameOrigin } from "@/lib/request";
import { getSettings } from "@/lib/settings";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ token: string }> };
const schema = z.object({ password: z.string().min(1, "Enter the password").max(200) });

export const POST = route<Ctx>(async (req, { params }) => {
  if (!sameOrigin(req)) throw new HttpError(403, "Cross-site request blocked");
  const { token } = await params;
  const { password } = schema.parse(await jsonBody(req));
  const ip = clientIp(req.headers);
  const s = await getSettings();

  const keyA = `unlock:${token}:${ip}`;
  const keyB = `unlock-ip:${ip}`;
  const [a, b] = await Promise.all([
    rateLimit(keyA, s.maxAttempts, s.lockMinutes * 60, s.lockMinutes * 60),
    rateLimit(keyB, s.maxAttempts * 6, s.lockMinutes * 60, s.lockMinutes * 60),
  ]);
  const grant = await db.accessGrant.findUnique({ where: { token }, include: { course: true } });
  const blocked = !a.ok ? a : !b.ok ? b : null;
  if (blocked && !blocked.ok) {
    await logActivity("UNLOCK_BLOCKED", { req, grantId: grant?.id, courseId: grant?.courseId });
    throw new HttpError(429, `Too many wrong attempts. Try again in ${Math.ceil(blocked.retryAfter / 60)} min.`);
  }

  const good = grant ? await checkPassword(grant.passwordHash, password) : (await burnVerify(password), false);
  if (!grant || !good) {
    await logActivity("UNLOCK_FAILED", { req, grantId: grant?.id, courseId: grant?.courseId });
    const left = a.ok ? a.remaining : 0;
    throw new HttpError(401, left > 0 ? `That password isn't right. ${left} attempt${left === 1 ? "" : "s"} left.` : "That password isn't right.");
  }
  const state = grantUsable(grant);
  if (state !== "ok") {
    const msg = state === "expired" ? "This access has expired. Ask your instructor for a new one." : "This access isn't available right now.";
    throw new HttpError(403, msg);
  }
  await rateReset(keyA);
  await addStudentSession(grant.id, ip, req.headers.get("user-agent"));
  await logActivity("UNLOCK_SUCCESS", { req, grantId: grant.id, courseId: grant.courseId });
  return ok({ redirect: `/learn/${grant.token}` });
});
