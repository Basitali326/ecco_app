import "server-only";
import { del } from "@vercel/blob";
import type { z } from "zod";
import { prisma } from "./db";
import { COLLECTIONS, MAX_DOCS_PER_PERSON, atLeast, type Collection, type UserRole } from "./constants";
import { toDbDate, toDbDateOrNull } from "./dates";
import { HttpError } from "./session";
import * as S from "./schemas";
import * as X from "./serialize";
import type { AppData, SessionUser } from "./types";

const bookingInclude = { workers: true } as const;
const driverName = { driver: { select: { name: true } } } as const;

/** Removes files from Blob storage. Failures are logged, never block the delete. */
async function removeFiles(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    await del(list);
  } catch (e) {
    console.error("[blob] delete failed", e);
  }
}

// ───────────── Bookings ─────────────

async function saveBooking(raw: unknown) {
  const b = S.bookingInput.parse(raw);

  // Link workers / driver to saved records when the id is real, otherwise keep the typed name.
  const staffIds = b.workers.map((w) => w.id).filter((x) => !x.startsWith("n:"));
  const known = new Set(
    (await prisma.staff.findMany({ where: { id: { in: staffIds } }, select: { id: true } })).map((s) => s.id),
  );
  let driverId: string | null = null;
  if (b.driver && !b.driver.id.startsWith("n:")) {
    const d = await prisma.driver.findUnique({ where: { id: b.driver.id }, select: { id: true } });
    driverId = d?.id ?? null;
  }

  const data = {
    client: b.client,
    phone: b.phone,
    type: b.type,
    address: b.address,
    date: toDbDate(b.date),
    time: b.time,
    hours: b.hours,
    rate: b.rate,
    total: Math.round(b.hours * b.rate * 100) / 100,
    tasks: b.tasks,
    notes: b.notes,
    photos: b.photos,
    done: b.done,
    payment: b.pay || null,
    driverId,
    driverName: b.driver?.name ?? "",
  };
  const workers = b.workers.map((w, position) => ({
    name: w.name,
    position,
    staffId: known.has(w.id) ? w.id : null,
  }));

  const row = await prisma.$transaction(async (tx) => {
    const existing = b.id ? await tx.booking.findUnique({ where: { id: b.id }, select: { done: true, photos: true } }) : null;
    if (existing) {
      await tx.bookingWorker.deleteMany({ where: { bookingId: b.id } });
      return tx.booking.update({
        where: { id: b.id },
        data: { ...data, workers: { create: workers } },
        include: bookingInclude,
      });
    }
    return tx.booking.create({
      data: { ...(b.id ? { id: b.id } : {}), ...data, workers: { create: workers } },
      include: bookingInclude,
    });
  });
  return X.toBooking(row);
}

// ───────────── People ─────────────

const personData = (p: z.infer<typeof S.staffInput> | z.infer<typeof S.driverInput>) => ({
  name: p.name,
  phone: p.phone,
  salary: p.salary,
  nationality: p.nat,
  joinedAt: toDbDateOrNull(p.joined),
  visaExpiry: toDbDateOrNull(p.visa),
  area: p.area,
  emergencyContact: p.emg,
  notes: p.notes,
  photoUrl: p.photo,
});

async function saveStaff(raw: unknown) {
  const p = S.staffInput.parse(raw);
  const data = { ...personData(p), role: p.role };
  const old = p.id ? await prisma.staff.findUnique({ where: { id: p.id }, select: { photoUrl: true } }) : null;
  const row = old
    ? await prisma.staff.update({ where: { id: p.id }, data })
    : await prisma.staff.create({ data: { ...(p.id ? { id: p.id } : {}), ...data } });
  if (old && old.photoUrl && old.photoUrl !== row.photoUrl) await removeFiles([old.photoUrl]);
  return X.toStaff(row);
}

async function saveDriver(raw: unknown) {
  const p = S.driverInput.parse(raw);
  const data = { ...personData(p), vehicle: p.vehicle, petrolPerDay: p.petrol, workingDays: p.days };
  const old = p.id ? await prisma.driver.findUnique({ where: { id: p.id }, select: { photoUrl: true } }) : null;
  const row = old
    ? await prisma.driver.update({ where: { id: p.id }, data })
    : await prisma.driver.create({ data: { ...(p.id ? { id: p.id } : {}), ...data } });
  if (old && old.photoUrl && old.photoUrl !== row.photoUrl) await removeFiles([old.photoUrl]);
  return X.toDriver(row);
}

// ───────────── Driver logs, fines, expenses ─────────────

async function saveDriverLog(raw: unknown) {
  const l = S.driverLogInput.parse(raw);
  const data = {
    driverId: l.driverId,
    date: toDbDate(l.date),
    km: l.km,
    petrol: l.petrol,
    photoMorning: l.photos.m ?? "",
    photoEvening: l.photos.e ?? "",
    photoPetrol: l.photos.p ?? "",
    photoBill: l.photos.b ?? "",
  };
  const row = await prisma.driverLog.upsert({
    where: { id: l.id ?? "" },
    create: { ...(l.id ? { id: l.id } : {}), ...data },
    update: data,
    include: driverName,
  });
  return X.toDriverLog(row);
}

async function saveFine(raw: unknown) {
  const f = S.fineInput.parse(raw);
  const data = { driverId: f.driverId, date: toDbDate(f.date), amount: f.amount, note: f.note, paid: f.paid };
  const row = await prisma.fine.upsert({
    where: { id: f.id ?? "" },
    create: { ...(f.id ? { id: f.id } : {}), ...data },
    update: data,
    include: driverName,
  });
  return X.toFine(row);
}

async function saveExpense(raw: unknown) {
  const e = S.expenseInput.parse(raw);
  const data = { label: e.label, amount: e.amount, date: toDbDate(e.date) };
  const row = await prisma.expense.upsert({
    where: { id: e.id ?? "" },
    create: { ...(e.id ? { id: e.id } : {}), ...data },
    update: data,
  });
  return X.toExpense(row);
}

// ───────────── Attendance (one record per person per day) ─────────────

async function saveAttendance(raw: unknown) {
  const a = S.attendanceInput.parse(raw);
  let staffId: string | null = null;
  let driverId: string | null = null;
  if (a.kind === "d") {
    const d = await prisma.driver.findUnique({ where: { id: a.personId }, select: { id: true } });
    if (!d) throw new HttpError(400, "Driver not found");
    driverId = d.id;
  } else if (!a.personId.startsWith("n:")) {
    const s = await prisma.staff.findUnique({ where: { id: a.personId }, select: { id: true } });
    staffId = s?.id ?? null;
  }
  const date = toDbDate(a.date);
  const data = {
    personKey: a.pkey,
    kind: a.kind === "d" ? ("DRIVER" as const) : ("WORKER" as const),
    staffId,
    driverId,
    personName: a.personName,
    date,
    type: a.type,
    note: a.note,
  };
  const row = await prisma.attendance.upsert({
    where: { personKey_date: { personKey: a.pkey, date } },
    create: { ...(a.id ? { id: a.id } : {}), ...data },
    update: data,
  });
  return X.toAttendance(row);
}

// ───────────── Documents ─────────────

async function saveDoc(raw: unknown) {
  const d = S.docInput.parse(raw);
  const [staff, driver] = await Promise.all([
    prisma.staff.findUnique({ where: { id: d.ownerId }, select: { id: true } }),
    prisma.driver.findUnique({ where: { id: d.ownerId }, select: { id: true } }),
  ]);
  if (!staff && !driver) throw new HttpError(400, "Owner not found");
  const owner = staff ? { staffId: d.ownerId } : { driverId: d.ownerId };
  const existing = d.id ? await prisma.document.findUnique({ where: { id: d.id } }) : null;
  if (!existing) {
    const count = await prisma.document.count({ where: owner });
    if (count >= MAX_DOCS_PER_PERSON) throw new HttpError(400, `Maximum ${MAX_DOCS_PER_PERSON} documents per person`);
  }
  const row = existing
    ? await prisma.document.update({ where: { id: d.id }, data: { label: d.label, url: d.url, ...owner } })
    : await prisma.document.create({ data: { ...(d.id ? { id: d.id } : {}), label: d.label, url: d.url, ...owner } });
  return X.toDoc(row);
}

// ───────────── Registry ─────────────

export { COLLECTIONS, type Collection };

interface Spec {
  /** Minimum role allowed to create, update or delete. */
  write: UserRole;
  save: (raw: unknown) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
}

export const registry: Record<Collection, Spec> = {
  bookings: {
    write: "STAFF",
    save: saveBooking,
    async remove(id) {
      const b = await prisma.booking.delete({ where: { id } });
      await removeFiles(b.photos);
    },
  },
  staff: {
    write: "MANAGER",
    save: saveStaff,
    async remove(id) {
      const docs = await prisma.document.findMany({ where: { staffId: id }, select: { url: true } });
      const s = await prisma.staff.delete({ where: { id } }); // documents & attendance cascade
      await removeFiles([s.photoUrl, ...docs.map((d) => d.url)]);
    },
  },
  drivers: {
    write: "MANAGER",
    save: saveDriver,
    async remove(id) {
      const [docs, logs] = await Promise.all([
        prisma.document.findMany({ where: { driverId: id }, select: { url: true } }),
        prisma.driverLog.findMany({ where: { driverId: id } }),
      ]);
      const d = await prisma.driver.delete({ where: { id } }); // logs, fines, docs, attendance cascade
      await removeFiles([
        d.photoUrl,
        ...docs.map((x) => x.url),
        ...logs.flatMap((l) => [l.photoMorning, l.photoEvening, l.photoPetrol, l.photoBill]),
      ]);
    },
  },
  driverlogs: {
    write: "MANAGER",
    save: saveDriverLog,
    async remove(id) {
      const l = await prisma.driverLog.delete({ where: { id } });
      await removeFiles([l.photoMorning, l.photoEvening, l.photoPetrol, l.photoBill]);
    },
  },
  fines: { write: "MANAGER", save: saveFine, remove: async (id) => void (await prisma.fine.delete({ where: { id } })) },
  expenses: { write: "MANAGER", save: saveExpense, remove: async (id) => void (await prisma.expense.delete({ where: { id } })) },
  attendance: { write: "STAFF", save: saveAttendance, remove: async (id) => void (await prisma.attendance.delete({ where: { id } })) },
  docs: {
    write: "MANAGER",
    save: saveDoc,
    async remove(id) {
      const d = await prisma.document.delete({ where: { id } });
      await removeFiles([d.url]);
    },
  },
};

export function isCollection(x: string): x is Collection {
  return (COLLECTIONS as readonly string[]).includes(x);
}

// Small targeted updates (toggle buttons) so the UI does not resend whole records.
export async function patchRecord(c: Collection, id: string, body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  if (c === "bookings" && typeof b.done === "boolean") {
    const row = await prisma.booking.update({ where: { id }, data: { done: b.done }, include: bookingInclude });
    return X.toBooking(row);
  }
  if (c === "fines" && typeof b.paid === "boolean") {
    const row = await prisma.fine.update({ where: { id }, data: { paid: b.paid }, include: driverName });
    return X.toFine(row);
  }
  throw new HttpError(400, "Unsupported update");
}

// ───────────── Load everything the UI needs ─────────────

export async function loadAll(user: SessionUser): Promise<AppData> {
  const manager = atLeast(user.role, "MANAGER");
  const [bookings, staff, drivers, attendance] = await Promise.all([
    prisma.booking.findMany({ include: bookingInclude, orderBy: [{ date: "asc" }, { time: "asc" }] }),
    prisma.staff.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.driver.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.attendance.findMany({ orderBy: { date: "asc" } }),
  ]);

  const data: AppData = {
    bookings: bookings.map(X.toBooking),
    staff: staff.map(X.toStaff),
    drivers: drivers.map(X.toDriver),
    attendance: attendance.map(X.toAttendance),
    driverlogs: [],
    fines: [],
    expenses: [],
    docs: [],
  };

  if (!manager) {
    // Staff accounts see names and phones only – no salaries, ID details or documents.
    data.staff = data.staff.map((s) => ({ ...s, salary: 0, nat: "", joined: "", visa: "", area: "", emg: "", notes: "" }));
    data.drivers = data.drivers.map((d) => ({ ...d, salary: 0, petrol: 0, nat: "", joined: "", visa: "", area: "", emg: "", notes: "" }));
    return data;
  }

  const [logs, fines, expenses, docs] = await Promise.all([
    prisma.driverLog.findMany({ include: driverName, orderBy: { date: "asc" } }),
    prisma.fine.findMany({ include: driverName, orderBy: { date: "asc" } }),
    prisma.expense.findMany({ orderBy: { date: "asc" } }),
    prisma.document.findMany({ orderBy: { createdAt: "asc" } }),
  ]);
  data.driverlogs = logs.map(X.toDriverLog);
  data.fines = fines.map(X.toFine);
  data.expenses = expenses.map(X.toExpense);
  data.docs = docs.map(X.toDoc);
  return data;
}
