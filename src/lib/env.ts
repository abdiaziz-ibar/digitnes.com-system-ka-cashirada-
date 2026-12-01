import path from "node:path";

const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export const env = {
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  isProd: process.env.NODE_ENV === "production",
  storageDir: path.resolve(process.env.STORAGE_DIR ?? "./storage"),
  maxZipBytes: num(process.env.MAX_ZIP_MB, 2048) * 1024 * 1024,
  maxUncompressedBytes: num(process.env.MAX_UNCOMPRESSED_MB, 4096) * 1024 * 1024,
  maxFileBytes: num(process.env.MAX_FILE_MB, 512) * 1024 * 1024,
  maxEntries: num(process.env.MAX_ENTRIES, 10000),
  maxRatio: num(process.env.MAX_COMPRESSION_RATIO, 150),
  adminSessionMs: num(process.env.ADMIN_SESSION_MINUTES, 480) * 60_000,
  studentSessionMs: num(process.env.STUDENT_SESSION_MINUTES, 720) * 60_000,
  clam: process.env.CLAMSCAN_ENABLED === "1",
  trustProxy: process.env.TRUST_PROXY === "1",
};
