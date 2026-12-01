import { z } from "zod";
import { db } from "@/lib/db";
import { route, ok, jsonBody } from "@/lib/api";
import { HttpError, requireStudentForGrant } from "@/lib/auth";
import { sameOrigin } from "@/lib/request";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/security";

type Ctx = { params: Promise<{ token: string }> };
const schema = z.object({
  fileId: z.string().min(1),
  position: z.number().min(0).max(1).default(0),
  page: z.number().int().min(1).max(100000).default(1),
  completed: z.boolean().optional(),
});
const suspicious = z.object({ reason: z.enum(["print", "save", "copy", "devtools", "contextmenu"]), fileId: z.string().optional() });

export const POST = route<Ctx>(async (req, { params }) => {
  if (!sameOrigin(req)) throw new HttpError(403, "Cross-site request blocked");
  const { token } = await params;
  const { grant, course } = await requireStudentForGrant(token);
  const body = await jsonBody(req);

  if (body && typeof body === "object" && "reason" in body) {
    const s = suspicious.parse(body);
    const rl = await rateLimit(`sus:${grant.id}:${s.reason}`, 3, 600, 600);
    if (rl.ok) await logActivity("SUSPICIOUS", { req, grantId: grant.id, courseId: course.id, fileId: s.fileId, meta: { reason: `Tried to ${s.reason}` } });
    return ok();
  }

  const d = schema.parse(body);
  const file = await db.courseFile.findFirst({ where: { id: d.fileId, courseId: course.id }, select: { id: true } });
  if (!file) throw new HttpError(404, "File not found");
  await db.readingProgress.upsert({
    where: { grantId_fileId: { grantId: grant.id, fileId: file.id } },
    create: { grantId: grant.id, fileId: file.id, position: d.position, page: d.page, completed: d.completed ?? false },
    update: { position: d.position, page: d.page, ...(d.completed !== undefined ? { completed: d.completed } : {}) },
  });
  return ok();
});
