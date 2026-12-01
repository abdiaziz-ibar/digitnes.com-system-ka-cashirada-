import { db } from "@/lib/db";
import { route, ok } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const { id } = await params;
  const u = await db.zipUpload.findUnique({ where: { id } });
  if (!u) throw new HttpError(404, "Upload not found");
  return ok({ status: u.status, error: u.error, fileCount: u.fileCount, skipped: u.skippedCount, scan: u.scanResult });
});
