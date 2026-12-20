// Creates the first OWNER account. Run once: `npm run db:seed`
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! }),
});

async function main() {
  const username = (process.env.SEED_OWNER_USERNAME ?? "owner").trim().toLowerCase();
  const password = process.env.SEED_OWNER_PASSWORD ?? "";
  const name = process.env.SEED_OWNER_NAME ?? "Owner";
  if (password.length < 8) throw new Error("Set SEED_OWNER_PASSWORD (at least 8 characters) before seeding.");

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    console.log(`User "${username}" already exists – nothing to do.`);
    return;
  }
  await prisma.user.create({
    data: { username, name, role: "OWNER", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Owner account "${username}" created.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
