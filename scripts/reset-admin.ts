import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/security";

async function main() {
  const [email, pw] = process.argv.slice(2);
  if (!email || !pw) { console.log("usage: tsx scripts/reset-admin.ts <email> <new-password>"); return; }
  const a = await db.admin.findUnique({ where: { email: email.toLowerCase() } });
  if (!a) { console.log("No such admin"); return; }
  await db.admin.update({ where: { id: a.id }, data: { passwordHash: await hashPassword(pw), disabled: false } });
  await db.adminSession.deleteMany({ where: { adminId: a.id } });
  await db.rateLimit.deleteMany({});
  console.log("Password reset for", a.email);
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
