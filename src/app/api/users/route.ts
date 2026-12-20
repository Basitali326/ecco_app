import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { readJson, route } from "@/lib/api";
import { userCreateInput } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import { toUserRow } from "@/lib/users";

export const GET = route(async () => {
  await requireUser("OWNER");
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json(users.map(toUserRow));
});

export const POST = route(async (req) => {
  await requireUser("OWNER");
  const input = userCreateInput.parse(await readJson(req));
  const user = await prisma.user.create({
    data: {
      username: input.username,
      name: input.name,
      role: input.role,
      passwordHash: await bcrypt.hash(input.password, 12),
    },
  });
  return NextResponse.json(toUserRow(user), { status: 201 });
});
