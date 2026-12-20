import "server-only";
import type * as P from "@/generated/prisma/client";
import { fromDbDate } from "./dates";
import type {
  Attendance, Booking, Doc, Driver, DriverLog, Expense, Fine, Payment, Staff,
} from "./types";

type Dec = { toNumber(): number } | number | null | undefined;
const num = (d: Dec) => (d == null ? 0 : typeof d === "number" ? d : d.toNumber());

export type BookingRow = P.Booking & { workers: P.BookingWorker[] };
export type LogRow = P.DriverLog & { driver: { name: string } };
export type FineRow = P.Fine & { driver: { name: string } };

export const toBooking = (b: BookingRow): Booking => ({
  id: b.id,
  client: b.client,
  phone: b.phone,
  type: b.type,
  address: b.address,
  date: fromDbDate(b.date),
  time: b.time,
  hours: num(b.hours),
  rate: num(b.rate),
  total: num(b.total),
  tasks: b.tasks,
  notes: b.notes,
  photos: b.photos,
  done: b.done,
  pay: (b.payment ?? "") as Payment,
  workers: [...b.workers]
    .sort((a, c) => a.position - c.position)
    .map((w) => ({ id: w.staffId ?? `n:${w.name.toLowerCase()}`, name: w.name })),
  driver: b.driverId || b.driverName
    ? { id: b.driverId ?? `n:${b.driverName.toLowerCase()}`, name: b.driverName }
    : null,
});

export const toStaff = (s: P.Staff): Staff => ({
  id: s.id,
  name: s.name,
  phone: s.phone,
  role: s.role,
  salary: num(s.salary),
  nat: s.nationality,
  joined: fromDbDate(s.joinedAt),
  visa: fromDbDate(s.visaExpiry),
  area: s.area,
  emg: s.emergencyContact,
  notes: s.notes,
  photo: s.photoUrl,
});

export const toDriver = (d: P.Driver): Driver => ({
  id: d.id,
  name: d.name,
  phone: d.phone,
  vehicle: d.vehicle,
  salary: num(d.salary),
  petrol: num(d.petrolPerDay),
  days: d.workingDays,
  nat: d.nationality,
  joined: fromDbDate(d.joinedAt),
  visa: fromDbDate(d.visaExpiry),
  area: d.area,
  emg: d.emergencyContact,
  notes: d.notes,
  photo: d.photoUrl,
});

export const toDriverLog = (l: LogRow): DriverLog => {
  const photos: DriverLog["photos"] = {};
  if (l.photoMorning) photos.m = l.photoMorning;
  if (l.photoEvening) photos.e = l.photoEvening;
  if (l.photoPetrol) photos.p = l.photoPetrol;
  if (l.photoBill) photos.b = l.photoBill;
  return {
    id: l.id,
    driverId: l.driverId,
    driverName: l.driver.name,
    date: fromDbDate(l.date),
    km: num(l.km),
    petrol: num(l.petrol),
    photos,
  };
};

export const toFine = (f: FineRow): Fine => ({
  id: f.id,
  driverId: f.driverId,
  driverName: f.driver.name,
  date: fromDbDate(f.date),
  amount: num(f.amount),
  note: f.note,
  paid: f.paid,
});

export const toExpense = (e: P.Expense): Expense => ({
  id: e.id,
  label: e.label,
  amount: num(e.amount),
  date: fromDbDate(e.date),
});

export const toAttendance = (a: P.Attendance): Attendance => ({
  id: a.id,
  pkey: a.personKey,
  personId: a.staffId ?? a.driverId ?? a.personKey.slice(2),
  personName: a.personName,
  kind: a.kind === "DRIVER" ? "d" : "w",
  date: fromDbDate(a.date),
  type: a.type,
  note: a.note,
});

export const toDoc = (d: P.Document): Doc => ({
  id: d.id,
  ownerId: d.staffId ?? d.driverId ?? "",
  label: d.label,
  url: d.url,
});
