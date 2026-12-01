import crypto from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { db } from "./db";

const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (pw: string) => hash(pw, ARGON);

export async function checkPassword(hashed: string, pw: string) {
  try {
    return await verify(hashed, pw);
  } catch {
    return false;
  }
}

/** Constant-work dummy verify so unknown accounts take as long as known ones. */
let dummy: Promise<string> | null = null;
export const burnVerify = async (pw: string) => {
  dummy ??= hash("dummy-password-for-timing", ARGON);
  return checkPassword(await dummy, pw);
};

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const safeEqual = (a: string, b: string) => {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

export function generatePassword(len = 10) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

/**
 * Fixed-window counter with lockout, stored in PostgreSQL so it works across instances.
 * Returns { ok:false, retryAfter } when the caller must be refused.
 */
export async function rateLimit(key: string, max: number, windowSec: number, blockSec: number) {
  const now = new Date();
  const row = await db.rateLimit.findUnique({ where: { key } });
  if (row?.blockedUntil && row.blockedUntil > now) {
    return { ok: false as const, retryAfter: Math.ceil((row.blockedUntil.getTime() - now.getTime()) / 1000), remaining: 0 };
  }
  const expired = !row || now.getTime() - row.windowStart.getTime() > windowSec * 1000;
  const count = expired ? 1 : row.count + 1;
  const blockedUntil = count > max ? new Date(now.getTime() + blockSec * 1000) : null;
  await db.rateLimit.upsert({
    where: { key },
    create: { key, count, windowStart: now, blockedUntil },
    update: expired ? { count: 1, windowStart: now, blockedUntil: null } : { count, blockedUntil },
  });
  if (blockedUntil) return { ok: false as const, retryAfter: blockSec, remaining: 0 };
  return { ok: true as const, remaining: Math.max(0, max - count) };
}

export const rateReset = (key: string) => db.rateLimit.deleteMany({ where: { key } }).catch(() => undefined);

export function passwordIssues(pw: string): string | null {
  if (pw.length < 12) return "Use at least 12 characters.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return "Mix upper case, lower case and a number.";
  return null;
}
