import type { ActivityType, Prisma } from "@prisma/client";
import { db } from "./db";
import { clientIp, geoLookup, parseUA } from "./request";

type Ctx = {
  req?: Request;
  adminId?: string | null;
  grantId?: string | null;
  courseId?: string | null;
  fileId?: string | null;
  meta?: Prisma.InputJsonValue;
};

export async function logActivity(type: ActivityType, c: Ctx = {}) {
  try {
    let ip: string | null = null;
    let ua: string | null = null;
    let geo: { country: string | null; city: string | null } = { country: null, city: null };
    if (c.req) {
      ip = clientIp(c.req.headers);
      ua = c.req.headers.get("user-agent")?.slice(0, 300) ?? null;
      geo = await geoLookup(ip, c.req.headers);
    }
    await db.activityLog.create({
      data: {
        type,
        adminId: c.adminId ?? null,
        grantId: c.grantId ?? null,
        courseId: c.courseId ?? null,
        fileId: c.fileId ?? null,
        ip,
        country: geo.country,
        city: geo.city,
        device: ua ? parseUA(ua) : null,
        userAgent: ua,
        meta: c.meta,
      },
    });
  } catch (e) {
    console.error("activity log failed", e);
  }
}
