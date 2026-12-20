// Input validation for every write. Shared by the API and the import tool.
import { z } from "zod";
import {
  ATTENDANCE_TYPES, FILE_PATH_RE, HOURS_MAX, HOURS_MIN, MAX_WORKERS, PROPERTY_TYPES,
  RATE_MAX, RATE_MIN, STAFF_ROLES, USER_ROLES,
} from "./constants";
import { DATE_RE } from "./dates";

const id = z.string().regex(/^[A-Za-z0-9:_\-.]{1,80}$/, "invalid id");
const text = (max: number) => z.string().trim().max(max).default("");
const name = z.string().trim().min(1, "required").max(120);
const date = z.string().regex(DATE_RE, "use YYYY-MM-DD");
const optDate = z.union([date, z.literal("")]).default("");
const money = z.coerce.number().min(0).max(10_000_000).default(0);
const file = z.string().regex(FILE_PATH_RE, "invalid file");
const optFile = z.union([file, z.literal("")]).default("");
const ref = z.object({ id: z.string().max(200), name: z.string().trim().min(1).max(120) });

export const bookingInput = z.object({
  id: id.optional(),
  client: name,
  phone: text(40),
  type: z.enum(PROPERTY_TYPES).default("Home"),
  address: text(500),
  date,
  time: z.string().regex(/^\d{2}:\d{2}$/, "use HH:MM").default("09:00"),
  hours: z.coerce.number().min(HOURS_MIN).max(HOURS_MAX),
  // Clamped like the original app instead of rejected
  rate: z.coerce.number().transform((r) => Math.min(RATE_MAX, Math.max(RATE_MIN, r || RATE_MIN))),
  tasks: z.array(z.string().max(60)).max(30).default([]),
  notes: text(2000),
  photos: z.array(file).max(20).default([]),
  done: z.boolean().default(false),
  pay: z.enum(["", "Cash", "Visa"]).default(""),
  workers: z.array(ref).max(MAX_WORKERS).default([]),
  driver: ref.nullable().default(null),
});

const person = {
  id: id.optional(),
  name,
  phone: text(40),
  salary: money,
  nat: text(60),
  joined: optDate,
  visa: optDate,
  area: text(200),
  emg: text(200),
  notes: text(2000),
  photo: optFile,
};

export const staffInput = z.object({ ...person, role: z.enum(STAFF_ROLES).default("Cleaner") });

export const driverInput = z.object({
  ...person,
  vehicle: text(40),
  petrol: money,
  days: z.coerce.number().int().min(0).max(31).default(26),
});

export const driverLogInput = z
  .object({
    id: id.optional(),
    driverId: id,
    date,
    km: z.coerce.number().min(0).max(100_000).default(0),
    petrol: money,
    photos: z
      .object({ m: optFile, e: optFile, p: optFile, b: optFile })
      .partial()
      .default({}),
  })
  .refine((l) => l.km > 0 || l.petrol > 0 || Object.values(l.photos).some(Boolean), {
    message: "Enter kilometers, petrol or a photo",
  });

export const fineInput = z.object({
  id: id.optional(),
  driverId: id,
  date,
  amount: z.coerce.number().positive().max(1_000_000),
  note: text(500),
  paid: z.boolean().default(false),
});

export const expenseInput = z.object({
  id: id.optional(),
  label: z.string().trim().min(1).max(200),
  amount: z.coerce.number().positive().max(10_000_000),
  date,
});

export const attendanceInput = z.object({
  id: id.optional(),
  pkey: z.string().regex(/^[wd]:.{1,200}$/),
  personId: z.string().max(200),
  personName: name,
  kind: z.enum(["w", "d"]),
  date,
  type: z.enum(ATTENDANCE_TYPES),
  note: text(500),
});

export const docInput = z.object({
  id: id.optional(),
  ownerId: id,
  label: text(200),
  url: file,
});

export const loginInput = z.object({
  username: z.string().trim().toLowerCase().min(1).max(60),
  password: z.string().min(1).max(200),
});

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,40}$/, "3–40 letters, numbers, dot, dash or underscore");
const password = z.string().min(8, "at least 8 characters").max(200);

export const userCreateInput = z.object({
  username,
  name,
  role: z.enum(USER_ROLES),
  password,
});

export const userUpdateInput = z.object({
  name: name.optional(),
  role: z.enum(USER_ROLES).optional(),
  active: z.boolean().optional(),
  password: password.optional(),
});

export type BookingInput = z.infer<typeof bookingInput>;
export type StaffInput = z.infer<typeof staffInput>;
export type DriverInput = z.infer<typeof driverInput>;
