import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { readJson, route } from "@/lib/api";
import { loginInput } from "@/lib/schemas";
import { createSession, HttpError } from "@/lib/session";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
// Compared against when the username does not exist, so timing does not reveal valid usernames.
const DUMMY_HASH = "$2b$12$ZlVtxZAyVI0cMctBEjagLOi2ypeY.Az1f9sUn0URx9.zR5L6uVTY6";

export const POST = route(async (req) => {
  const { username, password } = loginInput.parse(await readJson(req));
  const user = await prisma.user.findUnique({ where: { username } });

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    throw new HttpError(429, `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`);
  }

  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.active) {
    if (user) {
      const failed = user.failedLogins + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLogins: failed >= MAX_FAILURES ? 0 : failed,
          lockedUntil: failed >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      });
    }
    throw new HttpError(401, "Wrong username or password");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await createSession(user.id, user.sessionVersion);
  return NextResponse.json({ ok: true });
});
