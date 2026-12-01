import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { env } from "./env";

/** Private storage root. Only ever addressed by random server-generated keys, never user input. */
const KEY_RE = /^[a-z]+\/[A-Za-z0-9_-]{20,64}(\.[a-z0-9]{1,6})?$/;

export function newKey(kind: "zip" | "file" | "cover" | "preview", ext = "") {
  const safeExt = ext && /^[a-z0-9]{1,6}$/.test(ext) ? `.${ext}` : "";
  return `${kind}/${randomBytes(24).toString("base64url")}${safeExt}`;
}

export function resolveKey(key: string) {
  if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
  const full = path.resolve(env.storageDir, key);
  if (!full.startsWith(env.storageDir + path.sep)) throw new Error("Invalid storage path");
  return full;
}

export async function ensureDir(key: string) {
  await fsp.mkdir(path.dirname(resolveKey(key)), { recursive: true, mode: 0o700 });
}

export async function removeKey(key: string | null | undefined) {
  if (!key) return;
  try {
    await fsp.rm(resolveKey(key), { force: true });
  } catch {
    /* ignore */
  }
}

export const openRead = (key: string, opts?: { start: number; end: number }) => fs.createReadStream(resolveKey(key), opts);
export const statKey = (key: string) => fsp.stat(resolveKey(key));

export async function diskUsage() {
  let total = 0;
  const walk = async (dir: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else total += (await fsp.stat(p)).size;
    }
  };
  await walk(env.storageDir);
  return total;
}
