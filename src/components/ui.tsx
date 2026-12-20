"use client";
import { useState, type ReactNode } from "react";
import { fileUrl } from "@/lib/constants";
import type { AttendanceType } from "@/lib/constants";
import type { T } from "@/lib/i18n";
import type { Booking } from "@/lib/types";

export function Kpi({ label, value, color, small }: { label: ReactNode; value: ReactNode; color?: string; small?: boolean }) {
  return (
    <div className={`card${small ? " flat" : ""}`}>
      <div className="mut">{label}</div>
      <div className="big" style={{ color, fontSize: small ? 20 : undefined }}>{value}</div>
    </div>
  );
}

/** Simple scrollable table. Rows are arrays of cells. */
export function Table({ head, rows, empty = "—" }: { head: ReactNode[]; rows: ReactNode[][]; empty?: ReactNode }) {
  return (
    <div className="tscroll">
      <table>
        <thead>
          <tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
            ))
          ) : (
            <tr><td colSpan={head.length}>{empty}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Section({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`card ${className ?? ""}`}>
      {title && <h3>{title}</h3>}
      {children}
    </div>
  );
}

export function Banner({ children }: { children: ReactNode }) {
  return <div className="card banner">{children}</div>;
}

/** Image from the private store; click to enlarge. */
export function Photo({ path, size = 46, round, label }: { path: string; size?: number; round?: boolean; label?: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!path) return null;
  const src = fileUrl(path);
  return (
    <span className="photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        loading="lazy"
        onClick={() => setOpen(true)}
        style={{ width: size, height: size, borderRadius: round ? "50%" : 8 }}
      />
      {label && <small>{label}</small>}
      {open && (
        <div className="overlay" onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" />
        </div>
      )}
    </span>
  );
}

export function Avatar({ path, size = 44 }: { path?: string; size?: number }) {
  if (path) return <Photo path={path} size={size} round />;
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      👤
    </div>
  );
}

export function PayBadge({ pay, t }: { pay: Booking["pay"]; t: T }) {
  const bg = pay === "Cash" ? "#12a06f" : pay === "Visa" ? "#1a8cff" : "#e08a00";
  return (
    <span className="tag solid" style={{ background: bg }}>
      {t(pay === "Cash" ? "payC" : pay === "Visa" ? "payV" : "payN")}
    </span>
  );
}

export const ATT_TYPES: Record<AttendanceType, [string, string]> = {
  P: ["atP", "#17a673"],
  A: ["atA", "#e5484d"],
  S: ["atS", "#e08a00"],
  L: ["atL", "#1a8cff"],
  T: ["atT", "#8b6cf0"],
};

export function AttChip({ k }: { k: AttendanceType }) {
  return <span className="chip" style={{ background: ATT_TYPES[k][1] }}>{k}</span>;
}

export function DelBtn({ onClick }: { onClick: () => void }) {
  return <button className="sm" onClick={onClick} aria-label="Delete">🗑</button>;
}

/** Month picker that defaults to the current month. */
export function MonthInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />;
}

export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label>{label}</label>
      {children}
    </div>
  );
}
