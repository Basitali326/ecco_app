"use client";
import { Fragment } from "react";
import { byDateTime } from "@/lib/calc";
import { today } from "@/lib/dates";
import { TASK_KEY } from "@/lib/i18n";
import type { Booking } from "@/lib/types";
import { useStore } from "../store";
import { PayBadge, Photo } from "../ui";

export function Schedule({ onEdit }: { onEdit: (b: Booking) => void }) {
  const { data, t, patch, remove } = useStore();
  const list = [...data.bookings].sort(byDateTime);
  const td = today();

  if (!list.length) return <div className="card mut center">{t("empty")}</div>;

  let last = "";
  return (
    <div>
      {list.map((b) => {
        const header = b.date !== last;
        last = b.date;
        return (
          <Fragment key={b.id}>
            {header && (
              <div className="day">
                {new Date(`${b.date}T00:00`).toLocaleDateString(t("loc"), { weekday: "long", day: "numeric", month: "short" })}
                {b.date === td ? ` · ${t("today")}` : ""}
              </div>
            )}
            <div className="card">
              <div className="top">
                <div>
                  <b>{b.client}</b> <span className={`tag${b.done ? " done" : ""}`}>{b.done ? t("done") : t(b.type)}</span>
                  <div className="mut">🕘 {b.time} · {b.hours}{t("h")} × {b.rate} {t("aed")}</div>
                  <div className="mut">📍 {b.address || "—"}{b.phone ? ` · 📞 ${b.phone}` : ""}</div>
                </div>
                <div className="price">{b.total} {t("aed")}</div>
              </div>
              <div style={{ marginTop: 6 }}><PayBadge pay={b.pay} t={t} /></div>
              {b.tasks.length > 0 && (
                <div className="chips" style={{ marginTop: 8 }}>
                  {b.tasks.map((x) => <span key={x} className="tag">{t(TASK_KEY[x] ?? x)}</span>)}
                </div>
              )}
              {b.notes && <div className="mut" style={{ marginTop: 6 }}>📝 {b.notes}</div>}
              {(b.workers.length > 0 || b.driver) && (
                <div className="mut" style={{ marginTop: 6 }}>
                  {b.workers.length > 0 && `👷 ${b.workers.map((w) => w.name).join("، ")}`}
                  {b.driver && ` · 🚗 ${b.driver.name}`}
                </div>
              )}
              {b.photos.length > 0 && (
                <div className="photos">{b.photos.map((p) => <Photo key={p} path={p} size={72} />)}</div>
              )}
              <div className="acts">
                <button onClick={() => patch("bookings", b.id, { done: !b.done })}>{t(b.done ? "reopen" : "mark")}</button>
                <button onClick={() => onEdit(b)}>{t("edit")}</button>
                <button onClick={() => remove("bookings", b.id)}>{t("del")}</button>
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
