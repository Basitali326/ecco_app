"use client";
import { useMemo, useState } from "react";
import { HOURS_MAX, HOURS_MIN, MAX_WORKERS, PROPERTY_TYPES, RATE_MAX, RATE_MIN, TASKS, type PropertyType } from "@/lib/constants";
import { roster, toRef } from "@/lib/calc";
import { today } from "@/lib/dates";
import { TASK_KEY } from "@/lib/i18n";
import { uploadFile } from "@/lib/upload";
import type { Booking, Payment } from "@/lib/types";
import { useStore } from "../store";
import { Field, Photo } from "../ui";

const blank = () => ({
  client: "", phone: "", type: "Home" as PropertyType, address: "", date: today(), time: "09:00",
  hours: 3, rate: 30, tasks: [] as string[], notes: "", photos: [] as string[], pay: "" as Payment,
  workers: ["", "", "", "", ""], driver: "",
});

export function BookingForm({ editing, onDone }: { editing: Booking | null; onDone: () => void }) {
  const { data, t, save, toast } = useStore();
  const [f, setF] = useState(() =>
    editing
      ? {
          ...blank(),
          ...editing,
          workers: Array.from({ length: MAX_WORKERS }, (_, i) => editing.workers[i]?.name ?? ""),
          driver: editing.driver?.name ?? "",
        }
      : blank(),
  );
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const cleaners = useMemo(() => roster(data), [data]);
  const driverNames = useMemo(() => {
    const names = data.drivers.map((d) => d.name);
    data.bookings.forEach((b) => b.driver && !names.includes(b.driver.name) && names.push(b.driver.name));
    return names;
  }, [data]);

  const total = (Number(f.hours) || 0) * (Number(f.rate) || 0);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const paths: string[] = [];
      for (const file of Array.from(files)) paths.push(await uploadFile("bookings", file, f.client || "place"));
      setF((x) => ({ ...x, photos: [...x.photos, ...paths] }));
    } catch (e) {
      toast((e as Error).message || t("fail"), true);
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (!f.client.trim() || !f.date) return toast(t("req"), true);
    const seen = new Set<string>();
    const workers = f.workers
      .map((n) => toRef(n, data.staff))
      .filter((w): w is NonNullable<typeof w> => !!w && !seen.has(w.name.toLowerCase()) && !!seen.add(w.name.toLowerCase()));
    setBusy(true);
    const ok = await save("bookings", {
      ...(editing ? { id: editing.id, done: editing.done } : {}),
      client: f.client, phone: f.phone, type: f.type, address: f.address, date: f.date, time: f.time,
      hours: Number(f.hours), rate: Number(f.rate), tasks: f.tasks, notes: f.notes, photos: f.photos, pay: f.pay,
      workers, driver: toRef(f.driver, data.drivers),
    });
    setBusy(false);
    if (ok) {
      toast();
      onDone();
    }
  }

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label={t("client")}>
        <input value={f.client} onChange={(e) => set("client", e.target.value)} required maxLength={120} />
      </Field>
      <div className="row">
        <Field label={t("phone")}>
          <input value={f.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" maxLength={40} />
        </Field>
        <Field label={t("type")}>
          <select value={f.type} onChange={(e) => set("type", e.target.value as PropertyType)}>
            {PROPERTY_TYPES.map((p) => <option key={p} value={p}>{t(p)}</option>)}
          </select>
        </Field>
      </div>
      <Field label={t("addr")}>
        <input value={f.address} onChange={(e) => set("address", e.target.value)} placeholder={t("addrp")} maxLength={500} />
      </Field>
      <div className="row">
        <Field label={t("date")}><input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} required /></Field>
        <Field label={t("time")}><input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} required /></Field>
      </div>
      <div className="row">
        <Field label={t("hours")}>
          <input type="number" min={HOURS_MIN} max={HOURS_MAX} step={0.5} value={f.hours} onChange={(e) => set("hours", e.target.value as unknown as number)} />
        </Field>
        <Field label={t("rate")}>
          <input type="number" min={RATE_MIN} max={RATE_MAX} step={1} value={f.rate} onChange={(e) => set("rate", e.target.value as unknown as number)} />
        </Field>
      </div>

      <label>{t("tasks")}</label>
      <div className="chips">
        {TASKS.map((task) => (
          <label key={task} className={f.tasks.includes(task) ? "on" : ""}>
            <input
              type="checkbox"
              checked={f.tasks.includes(task)}
              onChange={(e) => set("tasks", e.target.checked ? [...f.tasks, task] : f.tasks.filter((x) => x !== task))}
            />
            {t(TASK_KEY[task])}
          </label>
        ))}
      </div>

      <label>{t("wkrs")}</label>
      <div className="row wrap">
        {f.workers.map((w, i) => (
          <input
            key={i}
            list="cleaner-list"
            value={w}
            placeholder={t("wn")}
            autoComplete="off"
            onChange={(e) => set("workers", f.workers.map((x, j) => (j === i ? e.target.value : x)))}
          />
        ))}
      </div>
      <datalist id="cleaner-list">{cleaners.map((p) => <option key={p.id} value={p.name} />)}</datalist>

      <Field label={t("drv")}>
        <input list="driver-list" value={f.driver} placeholder={t("drvp")} autoComplete="off" onChange={(e) => set("driver", e.target.value)} />
      </Field>
      <datalist id="driver-list">{driverNames.map((n) => <option key={n} value={n} />)}</datalist>

      <Field label={t("notes")}>
        <textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} />
      </Field>

      <Field label={t("photos")}>
        <input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
      </Field>
      <div className="mut">{uploading ? t("upl") : f.photos.length ? `${f.photos.length} ${t("att")}` : ""}</div>
      {f.photos.length > 0 && (
        <div className="photos">
          {f.photos.map((p) => (
            <span key={p} className="removable">
              <Photo path={p} size={64} />
              <button type="button" className="sm" onClick={() => set("photos", f.photos.filter((x) => x !== p))}>✕</button>
            </span>
          ))}
        </div>
      )}

      <Field label={t("pay")}>
        <select value={f.pay} onChange={(e) => set("pay", e.target.value as Payment)}>
          <option value="">⏳ Not paid · لم يُدفع</option>
          <option value="Cash">💵 Cash · نقداً</option>
          <option value="Visa">💳 Visa · بطاقة</option>
        </select>
      </Field>
      <p className="price" style={{ fontSize: 18 }}>{t("total")}: {total} {t("aed")}</p>
      <button className="p full" type="submit" disabled={busy || uploading}>{busy ? "…" : t("save")}</button>
    </form>
  );
}
