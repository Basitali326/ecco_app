import type { UserRow } from "./types";

export const toUserRow = (u: {
  id: string; username: string; name: string; role: UserRow["role"]; active: boolean;
  lastLoginAt: Date | null; createdAt: Date;
}): UserRow => ({
  id: u.id,
  username: u.username,
  name: u.name,
  role: u.role,
  active: u.active,
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
});
