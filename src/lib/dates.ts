// Calendar dates are stored as Postgres DATE and exchanged as "YYYY-MM-DD".
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function toDbDate(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}
export function toDbDateOrNull(s: string | undefined | null): Date | null {
  return s ? toDbDate(s) : null;
}
export function fromDbDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : "";
}
/** Local calendar date, e.g. today in the user's timezone. */
export function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function parseIso(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export const today = () => iso(new Date());
export const thisMonth = () => today().slice(0, 7);
