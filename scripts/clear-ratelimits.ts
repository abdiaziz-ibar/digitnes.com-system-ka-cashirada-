import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
db.rateLimit.deleteMany().then((r) => console.log("cleared", r.count)).finally(() => db.$disconnect());
