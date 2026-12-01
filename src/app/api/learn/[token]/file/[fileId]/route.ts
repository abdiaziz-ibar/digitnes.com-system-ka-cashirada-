import mammoth from "mammoth";
import fsp from "node:fs/promises";
import { db } from "@/lib/db";
import { route, noStore } from "@/lib/api";
import { HttpError, requireStudentForGrant } from "@/lib/auth";
import { resolveKey } from "@/lib/storage";
import { serveStored } from "@/lib/serve";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/security";

type Ctx = { params: Promise<{ token: string; fileId: string }> };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * The only way a student ever receives file bytes.
 * Every request re-checks: session cookie → grant → enabled/not expired/course published → file belongs to that course.
 */
export const GET = route<Ctx>(async (req, { params }) => {
  const { token, fileId } = await params;
  const { grant, course } = await requireStudentForGrant(token);

  const file = await db.courseFile.findFirst({ where: { id: fileId, courseId: course.id } });
  if (!file) throw new HttpError(404, "File not found");

  const rl = await rateLimit(`file:${grant.id}`, 900, 60, 300);
  if (!rl.ok) {
    await logActivity("SUSPICIOUS", { req, grantId: grant.id, courseId: course.id, meta: { reason: "Excessive file requests" } });
    throw new HttpError(429, "Slow down — too many requests.");
  }

  const range = req.headers.get("range");
  if (!range || range.startsWith("bytes=0-")) {
    await logActivity("FILE_OPENED", { req, grantId: grant.id, courseId: course.id, fileId: file.id, meta: { path: file.path } });
  }

  if (file.kind === "DOCX") {
    if (file.ext === "docx") {
      const buf = await fsp.readFile(resolveKey(file.storageKey));
      const { value } = await mammoth.convertToHtml({ buffer: buf }, { convertImage: mammoth.images.dataUri });
      const html = `<!doctype html><meta charset="utf-8"><style>body{font:16px/1.7 Georgia,serif;color:#1f2a44;max-width:760px;margin:24px auto;padding:0 20px}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #d5ddec;padding:6px 10px}</style><title>${esc(file.name)}</title>${value}`;
      return new Response(html, { headers: { ...noStore, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'", "X-Content-Type-Options": "nosniff" } });
    }
    if (!file.previewKey) throw new HttpError(415, "Preview isn't available for this document type");
    return serveStored(req, file.previewKey, "application/pdf");
  }
  if (file.kind === "PPTX") {
    if (!file.previewKey) throw new HttpError(415, "Presentation preview isn't available on this server");
    return serveStored(req, file.previewKey, "application/pdf");
  }
  return serveStored(req, file.storageKey, file.mime);
});
