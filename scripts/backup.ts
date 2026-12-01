import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const dir = process.env.BACKUP_DIR ?? "./backups";
const keep = Number(process.env.BACKUP_KEEP ?? 14);
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `digitnes-${new Date().toISOString().replace(/[:.]/g, "-")}.dump`);
const r = spawnSync("pg_dump", ["--format=custom", "--file", file, url.split("?")[0]], { stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);
const dumps = fs.readdirSync(dir).filter((f) => f.endsWith(".dump")).sort();
for (const old of dumps.slice(0, Math.max(0, dumps.length - keep))) fs.rmSync(path.join(dir, old));
console.log("Backup written:", file);
