// Business rules shared by client and server.
export const RATE_MIN = 25;
export const RATE_MAX = 40;
export const HOURS_MIN = 0.5;
export const HOURS_MAX = 12;
export const MAX_WORKERS = 5;
export const MAX_DOCS_PER_PERSON = 10;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const TASKS = [
  "Dusting", "Floors", "Kitchen", "Bathrooms", "Windows", "Bedrooms",
  "Balcony", "Fridge", "Oven", "Sofa / carpet", "Garbage", "Deep clean",
] as const;

export const PROPERTY_TYPES = ["Home", "Villa", "Office", "Other"] as const;
export const STAFF_ROLES = ["Cleaner", "Supervisor", "Admin", "Owner"] as const;
export const ATTENDANCE_TYPES = ["P", "A", "S", "L", "T"] as const;
export const COLLECTIONS = [
  "bookings", "staff", "drivers", "driverlogs", "fines", "expenses", "attendance", "docs",
] as const;
export type Collection = (typeof COLLECTIONS)[number];

export const USER_ROLES = ["OWNER", "MANAGER", "STAFF"] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type StaffRole = (typeof STAFF_ROLES)[number];
export type AttendanceType = (typeof ATTENDANCE_TYPES)[number];
export type UserRole = (typeof USER_ROLES)[number];

const RANK: Record<UserRole, number> = { STAFF: 0, MANAGER: 1, OWNER: 2 };
export const atLeast = (role: UserRole, min: UserRole) => RANK[role] >= RANK[min];

/** Uploaded files are stored as Blob pathnames, e.g. "staff/2026/abc-x1y2.jpg". */
export const FILE_PATH_RE = /^(bookings|staff|drivers|docs|logs)\/[A-Za-z0-9._\-\/]{1,200}$/;
export const fileUrl = (pathname: string) => (pathname ? `/api/files/${pathname}` : "");
