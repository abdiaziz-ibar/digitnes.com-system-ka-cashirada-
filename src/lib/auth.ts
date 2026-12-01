import { cookies } from "next/headers";
import type { AdminRole } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { randomToken, sha256, safeEqual } from "./security";
import { sameOrigin } from "./request";

export const ADMIN_COOKIE = "cdn_admin";
export const STUDENT_COOKIE = "cdn_s";

const cookieBase = { httpOnly: true, secure: env.isProd, sameSite: "lax" as const, path: "/" };

/* ---------------- Admin ---------------- */

export async function createAdminSession(adminId: string, ip: string, ua: string | null) {
  const token = randomToken();
  const csrf = randomToken(16);
  const expiresAt = new Date(Date.now() + env.adminSessionMs);
  await db.adminSession.create({ data: { tokenHash: sha256(token), adminId, csrfToken: csrf, ip, userAgent: ua?.slice(0, 300), expiresAt } });
  (await cookies()).set(ADMIN_COOKIE, token, { ...cookieBase, expires: expiresAt });
}

export async function getAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const s = await db.adminSession.findUnique({ where: { tokenHash: sha256(token) }, include: { admin: true } });
  if (!s || s.expiresAt < new Date() || s.admin.disabled) return null;
  return { id: s.admin.id, email: s.admin.email, name: s.admin.name, role: s.admin.role, csrf: s.csrfToken, sessionId: s.id };
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(ADMIN_COOKIE);
}

const RANK: Record<AdminRole, number> = { VIEWER: 0, EDITOR: 1, ADMIN: 2, OWNER: 3 };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Guard for admin API routes. Mutating requests need same-origin + CSRF header. */
export async function requireAdmin(req: Request, min: AdminRole = "VIEWER") {
  const admin = await getAdmin();
  if (!admin) throw new HttpError(401, "Not signed in");
  if (RANK[admin.role] < RANK[min]) throw new HttpError(403, "You don't have permission to do that");
  if (!["GET", "HEAD"].includes(req.method)) {
    if (!sameOrigin(req)) throw new HttpError(403, "Cross-site request blocked");
    const t = req.headers.get("x-csrf-token") ?? "";
    if (!safeEqual(t, admin.csrf)) throw new HttpError(403, "Invalid CSRF token");
  }
  return admin;
}

/* ---------------- Student ---------------- */

function readCookieTokens(raw: string | undefined) {
  return (raw ?? "").split(".").filter(Boolean).slice(0, 12);
}

export async function addStudentSession(grantId: string, ip: string, ua: string | null) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + env.studentSessionMs);
  await db.studentSession.create({ data: { tokenHash: sha256(token), grantId, ip, userAgent: ua?.slice(0, 300), expiresAt } });
  const jar = await cookies();
  const tokens = readCookieTokens(jar.get(STUDENT_COOKIE)?.value);
  tokens.push(token);
  jar.set(STUDENT_COOKIE, tokens.slice(-8).join("."), { ...cookieBase, expires: new Date(Date.now() + 30 * 864e5) });
  return { token, expiresAt };
}

export type GrantAccess = Awaited<ReturnType<typeof loadGrantAccess>>;

async function loadGrantAccess(grantId: string) {
  return db.accessGrant.findUnique({ where: { id: grantId }, include: { course: true } });
}

export function grantUsable(g: NonNullable<GrantAccess>) {
  if (!g.enabled || g.revokedAt) return "disabled" as const;
  if (g.expiresAt && g.expiresAt < new Date()) return "expired" as const;
  if (g.course.status !== "PUBLISHED") return "unpublished" as const;
  return "ok" as const;
}

/** All valid, currently-usable sessions held by this browser. */
export async function getStudentSessions() {
  const raw = (await cookies()).get(STUDENT_COOKIE)?.value;
  const tokens = readCookieTokens(raw);
  if (!tokens.length) return [];
  const sessions = await db.studentSession.findMany({
    where: { tokenHash: { in: tokens.map(sha256) }, expiresAt: { gt: new Date() } },
    include: { grant: { include: { course: true } } },
  });
  return sessions;
}

/** Verify this browser may read the course behind `grantToken`. Re-checked on every request. */
export async function requireStudentForGrant(grantToken: string) {
  const sessions = await getStudentSessions();
  const s = sessions.find((x) => x.grant.token === grantToken);
  if (!s) throw new HttpError(401, "Enter your password to continue");
  const state = grantUsable(s.grant);
  if (state !== "ok") throw new HttpError(403, "Access is no longer available");
  if (Date.now() - s.lastSeenAt.getTime() > 60_000) {
    db.studentSession.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }
  return { session: s, grant: s.grant, course: s.grant.course };
}
