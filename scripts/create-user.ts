// Usage: npm run user:create -- <username> <OWNER|MANAGER|STAFF> "<Full name>"
// The password is read from the NEW_USER_PASSWORD environment variable (never from the command line).
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const [username, role = "STAFF", name] = process.argv.slice(2);
const password = process.env.NEW_USER_PASSWORD ?? "";

if (!username || !["OWNER", "MANAGER", "STAFF"].includes(role) || password.length < 8) {
  console.error('Usage: NEW_USER_PASSWORD=... npm run user:create -- <username> <OWNER|MANAGER|STAFF> "<Full name>"');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
prisma.user
  .create({
    data: {
      username: username.toLowerCase(),
      name: name ?? username,
      role: role as "OWNER" | "MANAGER" | "STAFF",
      passwordHash: await bcrypt.hash(password, 12),
    },
  })
  .then((u) => console.log(`Created ${u.role} "${u.username}"`))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
