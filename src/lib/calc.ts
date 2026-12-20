// Pure helpers used by the screens and reports (ported from the original app).
import type { AppData, Booking, Driver, Ref, Staff } from "./types";
import type { T } from "./i18n";

export const sm = <X,>(a: X[], f: (x: X) => number | undefined | null) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const money = (n: number, t: T) => `${Math.round(n).toLocaleString("en-US")} ${t("aed")}`;
export const inMonth = (d: string | undefined, m: string) => (d || "").slice(0, 7) === m;
const lc = (s: string | undefined) => (s || "").toLowerCase();

export const byDateTime = (a: Booking, b: Booking) => (a.date + a.time).localeCompare(b.date + b.time);
export const byDateDesc = <X extends { date: string }>(a: X, b: X) => (b.date || "").localeCompare(a.date || "");

/** Cleaners: saved staff (not Admin/Owner) plus any free-typed worker names on bookings. */
export type RosterPerson = Pick<Staff, "id" | "name" | "phone" | "role">;
export function roster(data: AppData): RosterPerson[] {
  const seen = new Set<string>();
  const out: RosterPerson[] = [];
  for (const p of data.staff) {
    if (p.role === "Admin" || p.role === "Owner") continue;
    seen.add(lc(p.name));
    out.push(p);
  }
  for (const b of data.bookings)
    for (const w of b.workers) {
      const k = lc(w.name);
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push({ id: w.id, name: w.name, phone: "", role: "Cleaner" });
      }
    }
  return out;
}

export const hasWorker = (b: Booking, p: { id: string; name: string }) =>
  b.workers.some((w) => w.id === p.id || lc(w.name) === lc(p.name));

export const drivenBy = (b: Booking, d: Pick<Driver, "id" | "name">) =>
  !!b.driver && (b.driver.id === d.id || lc(b.driver.name) === lc(d.name));

export interface PersonOption { key: string; id: string; name: string; phone: string; kind: "w" | "d" }
export function people(data: AppData): PersonOption[] {
  const workers: PersonOption[] = roster(data).map((p) => ({ key: `w:${p.id}`, id: p.id, name: p.name, phone: p.phone || "", kind: "w" }));
  const drivers: PersonOption[] = data.drivers.map((d) => ({ key: `d:${d.id}`, id: d.id, name: d.name, phone: d.phone || "", kind: "d" }));
  return [...workers, ...drivers];
}

/** Resolve typed names to saved records (or "n:<name>" for unknown names). */
export function toRef(name: string, list: { id: string; name: string }[]): Ref | null {
  const n = name.trim();
  if (!n) return null;
  const m = list.find((x) => lc(x.name) === lc(n));
  return { id: m ? m.id : `n:${lc(n)}`, name: n };
}

export function daysUntil(dateStr: string, todayStr: string) {
  const a = new Date(`${dateStr}T00:00:00Z`).getTime();
  const b = new Date(`${todayStr}T00:00:00Z`).getTime();
  return Math.round((a - b) / 864e5);
}

/** Month figures used by Finance and the Owner report. */
export function monthTotals(data: AppData, m: string) {
  const bk = data.bookings.filter((b) => inMonth(b.date, m));
  const income = sm(bk.filter((b) => b.done), (b) => b.total);
  const pending = sm(bk.filter((b) => !b.done), (b) => b.total);
  const salaries = sm(data.staff, (p) => p.salary) + sm(data.drivers, (d) => d.salary);
  const petrol = sm(data.driverlogs.filter((l) => inMonth(l.date, m)), (l) => l.petrol);
  const expenses = data.expenses.filter((e) => inMonth(e.date, m));
  const other = sm(expenses, (e) => e.amount) + sm(data.fines.filter((f) => f.paid && inMonth(f.date, m)), (f) => f.amount);
  const totalCost = salaries + petrol + other;
  return { bk, income, pending, salaries, petrol, other, expenses, totalCost, net: income - totalCost };
}
