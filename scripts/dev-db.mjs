// Local development PostgreSQL (no Docker needed). Usage: node scripts/dev-db.mjs
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
const dir = "./.devdb/data";
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "digitnes", password: "devpass123", port: 5433, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });
if (!fs.existsSync(dir + "/PG_VERSION")) { await pg.initialise(); }
await pg.start();
try { await pg.createDatabase("digitnes_utf8"); } catch {}
console.log("DEV_DB_READY postgresql://digitnes:devpass123@localhost:5433/digitnes_utf8");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
setInterval(() => {}, 1 << 30);
