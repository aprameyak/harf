import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile();
} catch {}

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run promote -- user@example.com");
  process.exit(1);
}

const prisma = new PrismaClient();

prisma.user
  .update({ where: { email }, data: { role: "admin" } })
  .then(() => console.log(`${email} is now an admin`))
  .catch(() => {
    console.error(`No user with email ${email}`);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
