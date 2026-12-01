import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import yauzl from "yauzl";
import type { FileKind } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { ensureDir, newKey, removeKey, resolveKey } from "./storage";
import { logActivity } from "./activity";

export class ZipRejected extends Error {}

const TYPES: Record<string, { kind: FileKind; mime: string }> = {
  pdf: { kind: "PDF", mime: "application/pdf" },
  txt: { kind: "TEXT", mime: "text/plain; charset=utf-8" },
  md: { kind: "TEXT", mime: "text/plain; charset=utf-8" },
  jpg: { kind: "IMAGE", mime: "image/jpeg" },
  jpeg: { kind: "IMAGE", mime: "image/jpeg" },
  png: { kind: "IMAGE", mime: "image/png" },
  webp: { kind: "IMAGE", mime: "image/webp" },
  gif: { kind: "IMAGE", mime: "image/gif" },
  docx: { kind: "DOCX", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  doc: { kind: "DOCX", mime: "application/msword" },
  pptx: { kind: "PPTX", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  ppt: { kind: "PPTX", mime: "application/vnd.ms-powerpoint" },
  mp3: { kind: "AUDIO", mime: "audio/mpeg" },
  wav: { kind: "AUDIO", mime: "audio/wav" },
  ogg: { kind: "AUDIO", mime: "audio/ogg" },
  oga: { kind: "AUDIO", mime: "audio/ogg" },
  opus: { kind: "AUDIO", mime: "audio/ogg" },
  m4a: { kind: "AUDIO", mime: "audio/mp4" },
  aac: { kind: "AUDIO", mime: "audio/aac" },
  flac: { kind: "AUDIO", mime: "audio/flac" },
  mp4: { kind: "VIDEO", mime: "video/mp4" },
  m4v: { kind: "VIDEO", mime: "video/mp4" },
  mov: { kind: "VIDEO", mime: "video/mp4" },
  webm: { kind: "VIDEO", mime: "video/webm" },
};

const IGNORED = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/i;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

/** Normalise and validate a path from inside a ZIP. Throws ZipRejected on traversal attempts. */
export function sanitizeEntryPath(raw: string): string | null {
  if (raw.includes("\0")) throw new ZipRejected("ZIP contains an entry with a null byte");
  let p = raw.replace(/\\/g, "/").normalize("NFC");
  if (p.startsWith("/") || /^[A-Za-z]:/.test(p)) throw new ZipRejected("ZIP contains an absolute path");
  const parts = p.split("/").filter((s) => s !== "" && s !== ".");
  if (parts.some((s) => s === "..")) throw new ZipRejected("ZIP contains a path traversal entry (..)");
  const clean = parts.map((s) => s.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_").slice(0, 150).trim() || "_").map((s) => (RESERVED.test(s) ? `_${s}` : s));
  p = clean.join("/");
  return p.length > 400 ? null : p;
}

function magicOk(ext: string, head: Buffer) {
  const s = (a: number[], off = 0) => a.every((b, i) => head[off + i] === b);
  switch (ext) {
    case "pdf": return head.subarray(0, 1024).includes(Buffer.from("%PDF-"));
    case "png": return s([0x89, 0x50, 0x4e, 0x47]);
    case "jpg": case "jpeg": return s([0xff, 0xd8, 0xff]);
    case "gif": return s([0x47, 0x49, 0x46, 0x38]);
    case "webp": return s([0x52, 0x49, 0x46, 0x46]) && s([0x57, 0x45, 0x42, 0x50], 8);
    case "docx": case "pptx": return s([0x50, 0x4b]);
    case "doc": case "ppt": return s([0xd0, 0xcf, 0x11, 0xe0]) || s([0x50, 0x4b]);
    case "txt": case "md": return !head.includes(0);
    case "mp3": return s([0x49, 0x44, 0x33]) || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
    case "aac": return head[0] === 0xff && (head[1] & 0xf0) === 0xf0 || s([0x49, 0x44, 0x33]);
    case "wav": return s([0x52, 0x49, 0x46, 0x46]) && s([0x57, 0x41, 0x56, 0x45], 8);
    case "ogg": case "oga": case "opus": return s([0x4f, 0x67, 0x67, 0x53]);
    case "flac": return s([0x66, 0x4c, 0x61, 0x43]);
    case "m4a": case "mp4": case "m4v": case "mov": return s([0x66, 0x74, 0x79, 0x70], 4) || s([0x6d, 0x6f, 0x6f, 0x76], 4) || s([0x66, 0x72, 0x65, 0x65], 4) || s([0x6d, 0x64, 0x61, 0x74], 4) || s([0x77, 0x69, 0x64, 0x65], 4);
    case "webm": return s([0x1a, 0x45, 0xdf, 0xa3]);
    default: return false;
  }
}

function run(cmd: string, args: string[], timeoutMs: number) {
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    const t = setTimeout(() => p.kill("SIGKILL"), timeoutMs);
    p.on("error", () => { clearTimeout(t); resolve({ code: 127, out: "not installed" }); });
    p.on("close", (code) => { clearTimeout(t); resolve({ code, out }); });
  });
}

/** Convert a PPT/PPTX/DOC to PDF with LibreOffice (when installed) so it can be rendered in the viewer. */
async function convertToPdf(key: string, ext: string): Promise<string | null> {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "cdn-conv-"));
  try {
    const input = path.join(tmp, `in.${ext}`);
    await fsp.copyFile(resolveKey(key), input);
    const r = await run("soffice", ["--headless", "--norestore", `-env:UserInstallation=file://${tmp}/profile`, "--convert-to", "pdf", "--outdir", tmp, input], 180_000);
    if (r.code !== 0) return null;
    const outPath = path.join(tmp, "in.pdf");
    const st = await fsp.stat(outPath).catch(() => null);
    if (!st) return null;
    const pk = newKey("preview", "pdf");
    await ensureDir(pk);
    await fsp.copyFile(outPath, resolveKey(pk));
    return pk;
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function sniffRar(file: string) {
  const fd = await fsp.open(file, "r");
  try {
    const b = Buffer.alloc(7);
    await fd.read(b, 0, 7, 0);
    return b[0] === 0x52 && b[1] === 0x61 && b[2] === 0x72 && b[3] === 0x21 && b[4] === 0x1a && b[5] === 0x07;
  } finally { await fd.close(); }
}

type Out = { path: string; name: string; ext: string; kind: FileKind; mime: string; size: number; key: string; previewKey: string | null }[];

/** Extract a RAR archive (RAR4/RAR5) with the same path/size/type checks as ZIPs. Files are decoded in memory one at a time. */
async function extractRar(file: string, out: Out, written: string[]) {
  const { createExtractorFromData } = await import("node-unrar-js");
  const buf = await fsp.readFile(file);
  let extractor;
  try {
    extractor = await createExtractorFromData({ data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer });
  } catch {
    throw new ZipRejected("This is not a valid RAR file");
  }
  let headers;
  try { headers = [...extractor.getFileList().fileHeaders]; }
  catch { throw new ZipRejected("This RAR file is damaged or password-protected"); }

  let skipped = 0, total = 0, entries = 0;
  for (const h of headers) {
    if (h.flags.directory) continue;
    if (++entries > env.maxEntries) throw new ZipRejected(`Archive has more than ${env.maxEntries} entries`);
    if (h.flags.encrypted) throw new ZipRejected("RAR contains encrypted entries");
    const clean = sanitizeEntryPath(h.name);
    if (!clean || IGNORED.test(clean)) { skipped++; continue; }
    const name = clean.split("/").pop()!;
    const ext = (name.split(".").pop() ?? "").toLowerCase();
    const type = TYPES[ext];
    if (!type || !name.includes(".")) { skipped++; continue; }
    if (h.unpSize > env.maxFileBytes) throw new ZipRejected(`"${name}" is larger than the per-file limit`);
    if (h.unpSize > 1_048_576 && h.packSize > 0 && h.unpSize / h.packSize > env.maxRatio) throw new ZipRejected("Archive bomb protection: suspicious compression ratio");
    total += h.unpSize;
    if (total > env.maxUncompressedBytes) throw new ZipRejected("Archive is larger than the extraction limit");

    const { files } = extractor.extract({ files: [h.name] });
    const item = [...files][0];
    const data = item?.extraction;
    if (!data) { skipped++; continue; }
    if (data.length > env.maxFileBytes) throw new ZipRejected(`"${name}" is larger than the per-file limit`);
    if (!magicOk(ext, Buffer.from(data.subarray(0, 4096)))) { skipped++; continue; }

    const key = newKey("file", ext);
    await ensureDir(key);
    written.push(key);
    await fsp.writeFile(resolveKey(key), data, { mode: 0o600 });
    out.push({ path: clean, name, ext, kind: type.kind, mime: type.mime, size: data.length, key, previewKey: null });
  }
  return { skipped };
}

const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const processing = new Set<string>();

export async function processUpload(uploadId: string, opts: { replace: boolean; req?: Request }) {
  if (processing.has(uploadId)) return;
  processing.add(uploadId);
  const upload = await db.zipUpload.findUnique({ where: { id: uploadId } });
  if (!upload) { processing.delete(uploadId); return; }
  const written: string[] = [];
  try {
    await db.zipUpload.update({ where: { id: uploadId }, data: { status: "PROCESSING", error: null } });
    const zipPath = resolveKey(upload.storageKey);

    let scan = "not scanned";
    if (env.clam) {
      const r = await run("clamscan", ["--no-summary", zipPath], 600_000);
      if (r.code === 1) throw new ZipRejected("Malware scan flagged this ZIP");
      scan = r.code === 0 ? "clean (clamscan)" : "scan unavailable";
    }

    const isRar = await sniffRar(zipPath);
    const zip = isRar ? null : await new Promise<yauzl.ZipFile>((res, rej) =>
      yauzl.open(zipPath, { lazyEntries: true, validateEntrySizes: true, strictFileNames: false }, (e, z) => (e ? rej(new ZipRejected("This is not a valid ZIP file")) : res(z))),
    );

    const out: { path: string; name: string; ext: string; kind: FileKind; mime: string; size: number; key: string; previewKey: string | null }[] = [];
    let total = 0;
    let skipped = 0;
    let entries = 0;

    if (isRar) {
      const r = await extractRar(zipPath, out, written);
      skipped += r.skipped;
    }

    if (zip) await new Promise<void>((resolve, reject) => {
      const fail = (e: unknown) => { zip.close(); reject(e); };
      zip.on("error", fail);
      zip.on("end", () => resolve());
      zip.on("entry", async (entry: yauzl.Entry) => {
        try {
          if (++entries > env.maxEntries) throw new ZipRejected(`ZIP has more than ${env.maxEntries} entries`);
          const rawName = entry.fileName;
          if (rawName.endsWith("/")) return zip.readEntry();
          const attr = (entry.externalFileAttributes >>> 16) & 0xf000;
          if (attr === 0xa000) throw new ZipRejected("ZIP contains a symbolic link");
          if (entry.isEncrypted()) throw new ZipRejected("ZIP contains encrypted entries");
          const clean = sanitizeEntryPath(rawName);
          if (!clean || IGNORED.test(clean)) { skipped++; return zip.readEntry(); }
          const name = clean.split("/").pop()!;
          const ext = (name.split(".").pop() ?? "").toLowerCase();
          const type = TYPES[ext];
          if (!type || !name.includes(".")) { skipped++; return zip.readEntry(); }
          if (entry.uncompressedSize > env.maxFileBytes) throw new ZipRejected(`"${name}" is larger than the per-file limit`);
          if (entry.uncompressedSize > 1_048_576 && entry.compressedSize > 0 && entry.uncompressedSize / entry.compressedSize > env.maxRatio)
            throw new ZipRejected("ZIP bomb protection: suspicious compression ratio");
          total += entry.uncompressedSize;
          if (total > env.maxUncompressedBytes) throw new ZipRejected("ZIP is larger than the extraction limit");

          const key = newKey("file", ext);
          await ensureDir(key);
          written.push(key);
          let size = 0;
          const stream = await new Promise<NodeJS.ReadableStream>((res, rej) => zip.openReadStream(entry, (e, s) => (e || !s ? rej(e ?? new Error("read failed")) : res(s))));
          const guard = new Transform({
            transform(chunk, _enc, cb) {
              size += chunk.length;
              if (size > env.maxFileBytes || size > entry.uncompressedSize + 1) return cb(new ZipRejected("ZIP entry size mismatch"));
              cb(null, chunk);
            },
          });
          await pipeline(stream, guard, fs.createWriteStream(resolveKey(key), { mode: 0o600 }));

          const fd = await fsp.open(resolveKey(key), "r");
          const head = Buffer.alloc(4096);
          const { bytesRead } = await fd.read(head, 0, 4096, 0);
          await fd.close();
          if (!magicOk(ext, head.subarray(0, bytesRead))) {
            await removeKey(key);
            written.pop();
            skipped++;
            return zip.readEntry();
          }
          out.push({ path: clean, name, ext, kind: type.kind, mime: type.mime, size, key, previewKey: null });
          zip.readEntry();
        } catch (e) {
          fail(e);
        }
      });
      zip.readEntry();
    });

    if (!out.length) throw new ZipRejected("No supported learning files were found in this ZIP");

    for (const f of out) {
      if (f.kind === "PPTX" || f.ext === "doc") {
        try { f.previewKey = await convertToPdf(f.key, f.ext); } catch { f.previewKey = null; }
        if (f.previewKey) written.push(f.previewKey);
      }
    }

    out.sort((a, b) => natural.compare(a.path, b.path));

    await db.$transaction(async (tx) => {
      if (opts.replace) {
        const old = await tx.courseFile.findMany({ where: { courseId: upload.courseId, uploadId: { not: uploadId } }, select: { storageKey: true, previewKey: true } });
        await tx.courseFile.deleteMany({ where: { courseId: upload.courseId, uploadId: { not: uploadId } } });
        const oldUploads = await tx.zipUpload.findMany({ where: { courseId: upload.courseId, id: { not: uploadId } }, select: { id: true, storageKey: true } });
        await tx.zipUpload.deleteMany({ where: { id: { in: oldUploads.map((u) => u.id) } } });
        setTimeout(() => { old.forEach((o) => { removeKey(o.storageKey); removeKey(o.previewKey); }); oldUploads.forEach((u) => removeKey(u.storageKey)); }, 0);
      }
      const existing = new Set((await tx.courseFile.findMany({ where: { courseId: upload.courseId }, select: { path: true } })).map((x) => x.path));
      let order = 0;
      for (const f of out) {
        let p = f.path;
        for (let n = 2; existing.has(p); n++) p = f.path.replace(/(\.[^.\/]+)?$/, ` (${n})$1`);
        existing.add(p);
        await tx.courseFile.create({
          data: { courseId: upload.courseId, uploadId, path: p, name: p.split("/").pop()!, ext: f.ext, kind: f.kind, mime: f.mime, sizeBytes: BigInt(f.size), storageKey: f.key, previewKey: f.previewKey, sortOrder: order++ },
        });
      }
      await tx.zipUpload.update({
        where: { id: uploadId },
        data: { status: "READY", fileCount: out.length, skippedCount: skipped, uncompressedBytes: BigInt(total), scanResult: scan, processedAt: new Date() },
      });
    });
    await logActivity("ZIP_PROCESSED", { req: opts.req, courseId: upload.courseId, meta: { uploadId, files: out.length, skipped } });
  } catch (e) {
    for (const k of written) await removeKey(k);
    const unsafe = e instanceof Error && /relative path|absolute path|invalid characters/i.test(e.message);
    const msg = e instanceof ZipRejected ? e.message : unsafe ? "ZIP contains unsafe file paths (path traversal blocked)" : "The ZIP could not be processed";
    if (!(e instanceof ZipRejected) && !unsafe) console.error("zip processing failed", e);
    await db.zipUpload.update({ where: { id: uploadId }, data: { status: "FAILED", error: msg } }).catch(() => undefined);
    await logActivity("ZIP_REJECTED", { req: opts.req, courseId: upload.courseId, meta: { uploadId, reason: msg } });
  } finally {
    processing.delete(uploadId);
  }
}
