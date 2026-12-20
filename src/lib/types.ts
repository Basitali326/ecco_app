// Data shapes the UI works with (also the shape of the legacy JSON backup).
import type { AttendanceType, PropertyType, StaffRole, UserRole } from "./constants";

export type Ref = { id: string; name: string }; // id = record id, or "n:<name>" for free-typed names
export type Payment = "" | "Cash" | "Visa";

export interface Booking {
  id: string; client: string; phone: string; type: PropertyType; address: string;
  date: string; time: string; hours: number; rate: number; total: number;
  tasks: string[]; notes: string; photos: string[]; done: boolean; pay: Payment;
  workers: Ref[]; driver: Ref | null;
}
interface Person {
  id: string; name: string; phone: string; salary: number; nat: string; joined: string;
  visa: string; area: string; emg: string; notes: string; photo: string;
}
export interface Staff extends Person { role: StaffRole }
export interface Driver extends Person { vehicle: string; petrol: number; days: number }
export interface DriverLog {
  id: string; driverId: string; driverName: string; date: string; km: number; petrol: number;
  photos: Partial<Record<"m" | "e" | "p" | "b", string>>;
}
export interface Fine { id: string; driverId: string; driverName: string; date: string; amount: number; note: string; paid: boolean }
export interface Expense { id: string; label: string; amount: number; date: string }
export interface Attendance {
  id: string; pkey: string; personId: string; personName: string; kind: "w" | "d";
  date: string; type: AttendanceType; note: string;
}
export interface Doc { id: string; ownerId: string; label: string; url: string }

export interface AppData {
  bookings: Booking[]; staff: Staff[]; drivers: Driver[]; driverlogs: DriverLog[];
  fines: Fine[]; expenses: Expense[]; attendance: Attendance[]; docs: Doc[];
}

export interface SessionUser { id: string; username: string; name: string; role: UserRole }
export interface UserRow extends SessionUser { active: boolean; lastLoginAt: string | null; createdAt: string }
