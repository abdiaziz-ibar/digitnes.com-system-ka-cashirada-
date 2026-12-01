import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const db = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || password.length < 12) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 chars) in the environment.");
  const exists = await db.admin.findUnique({ where: { email } });
  if (exists) { console.log("Owner already exists:", email); return; }
  await db.admin.create({
    data: { email, name: process.env.ADMIN_NAME ?? "Administrator", role: "OWNER", passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }) },
  });
  console.log("Created owner:", email);
}
main().finally(() => db.$disconnect());
