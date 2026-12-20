import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { readJson, route } from "@/lib/api";
import { userUpdateInput } from "@/lib/schemas";
import { HttpError, requireUser } from "@/lib/session";
import { toUserRow } from "@/lib/users";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const me = await requireUser("OWNER");
  const { id } = await params;
  const input = userUpdateInput.parse(await readJson(req));

  if (id === me.id && (input.active === false || (input.role && input.role !== "OWNER"))) {
    throw new HttpError(400, "You cannot deactivate or demote your own account");
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.role !== undefined && { role: input.role }),
      ...(input.active !== undefined && { active: input.active }),
      ...(input.password && { passwordHash: await bcrypt.hash(input.password, 12), failedLogins: 0, lockedUntil: null }),
      // Any change to role, status or password signs that user out everywhere.
      ...((input.role || input.active === false || input.password) && { sessionVersion: { increment: 1 } }),
    },
  });
  return NextResponse.json(toUserRow(user));
});
