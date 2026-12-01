import fs from "node:fs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { route, ok } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { ensureDir, newKey, removeKey, resolveKey } from "@/lib/storage";
import { processUpload } from "@/lib/zip";
import { logActivity } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 3600;

type Ctx = { params: Promise<{ id: string }> };

/**
 * Raw streaming upload: body is the ZIP itself (Content-Type: application/zip).
 * Streamed straight to private disk with a hard size cap; extraction runs in the background.
 */
export const POST = route<Ctx>(async (req, { params }) => {
  const a = await requireAdmin(req, "EDITOR");
  const { id } = await params;
  const course = await db.course.findUnique({ where: { id } });
  if (!course) throw new HttpError(404, "Course not found");
  if (!req.body) throw new HttpError(400, "No file received");

  const url = new URL(req.url);
  const name = (url.searchParams.get("name") ?? "upload.zip").replace(/[^\w.\- ()]/g, "_").slice(0, 150);
  if (!/\.(zip|rar)$/i.test(name)) throw new HttpError(400, "Only .zip and .rar files are accepted");
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > env.maxZipBytes) throw new HttpError(413, `ZIP is larger than the ${Math.round(env.maxZipBytes / 1048576)} MB limit`);
  const replace = url.searchParams.get("replace") === "1";

  const key = newKey("zip", "zip");
  await ensureDir(key);
  const upload = await db.zipUpload.create({ data: { courseId: id, originalName: name, storageKey: key, status: "UPLOADING" } });

  const hash = createHash("sha256");
  let size = 0;
  const limiter = new Transform({
    transform(chunk, _e, cb) {
      size += chunk.length;
      if (size > env.maxZipBytes) return cb(new HttpError(413, "ZIP is larger than the upload limit"));
      hash.update(chunk);
      cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as never), limiter, fs.createWriteStream(resolveKey(key), { mode: 0o600 }));
  } catch (e) {
    await removeKey(key);
    await db.zipUpload.delete({ where: { id: upload.id } }).catch(() => undefined);
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "Upload was interrupted");
  }
  // Quick signature check before any heavy work.
  const fd = fs.openSync(resolveKey(key), "r");
  const sig = Buffer.alloc(4);
  fs.readSync(fd, sig, 0, 4, 0);
  fs.closeSync(fd);
  if (!((sig[0] === 0x50 && sig[1] === 0x4b) || (sig[0] === 0x52 && sig[1] === 0x61 && sig[2] === 0x72 && sig[3] === 0x21))) {
    await removeKey(key);
    await db.zipUpload.update({ where: { id: upload.id }, data: { status: "FAILED", error: "This file is not a ZIP or RAR archive", sizeBytes: BigInt(size) } });
    throw new HttpError(400, "This file is not a ZIP or RAR archive");
  }
  await db.zipUpload.update({ where: { id: upload.id }, data: { status: "UPLOADED", sizeBytes: BigInt(size), sha256: hash.digest("hex") } });
  await logActivity("ZIP_UPLOADED", { req, adminId: a.id, courseId: id, meta: { name, bytes: size } });

  void processUpload(upload.id, { replace, req });
  return ok({ uploadId: upload.id });
});
