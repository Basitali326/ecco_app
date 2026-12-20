"use client";
import { useState } from "react";
import { inMonth, money, r1, sm, drivenBy } from "@/lib/calc";
import { thisMonth, today } from "@/lib/dates";
import { uploadFile } from "@/lib/upload";
import type { Driver } from "@/lib/types";
import { DriverFile, DriversReport } from "../reports";
import { useStore } from "../store";
import { Avatar, Banner, MonthInput, Section } from "../ui";

const SLOTS = [
  ["m", "phm"],
  ["e", "phe"],
  ["p", "php"],
  ["b", "phb"],
] as const;

export function Drivers({ onEditDriver }: { onEditDriver: (d: Driver) => void }) {
  const { data, t, print } = useStore();
  const [month, setMonth] = useState(thisMonth());

  return (
    <div>
      <Banner>
        <b>🚗 {t("drivers")}</b>
        <div className="tb"><MonthInput value={month} onChange={setMonth} /></div>
      </Banner>

      {data.drivers.map((d) => {
        const logs = data.driverlogs.filter((l) => l.driverId === d.id && inMonth(l.date, month));
        const trips = data.bookings.filter((b) => inMonth(b.date, month) && drivenBy(b, d)).length;
        return (
          <details key={d.id} className="card">
            <summary className="driver-sum">
              <Avatar path={d.photo} size={52} />
              <span className="grow">
                <b style={{ fontSize: 17 }}>🚗 {d.name}</b> <span className="tag">{d.vehicle || "—"}</span>
                <br />
                <span className="mut">{r1(sm(logs, (x) => x.km))} km · {money(sm(logs, (x) => x.petrol), t)} · {trips} {t("dtrips")}</span>
              </span>
              <span style={{ fontSize: 20 }}>▾</span>
            </summary>
            <div style={{ marginTop: 12 }}><DriverFile driver={d} month={month} /></div>
            <button className="p full" style={{ marginTop: 12 }} onClick={() => print(`${t("dprof")} · ${d.name}`, month, <DriverFile driver={d} month={month} />)}>
              {t("dprint")}
            </button>
          </details>
        );
      })}

      <TripForm />
      <FineForm />
      <DriversReport month={month} onEdit={onEditDriver} />
    </div>
  );
}

function TripForm() {
  const { data, t, save, toast } = useStore();
  const [driverId, setDriverId] = useState("");
  const [km, setKm] = useState("");
  const [petrol, setPetrol] = useState("");
  const [date, setDate] = useState(today());
  const [files, setFiles] = useState<Partial<Record<"m" | "e" | "p" | "b", File>>>({});
  const [formKey, setFormKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const id = driverId || data.drivers[0]?.id || "";

  async function submit() {
    if (!id || !(Number(km) || Number(petrol) || Object.keys(files).length)) return toast(t("need"), true);
    setBusy(true);
    try {
      const photos: Record<string, string> = {};
      for (const [k, file] of Object.entries(files)) if (file) photos[k] = await uploadFile("logs", file, `log-${k}`, { maxSide: 1000, quality: 0.6 });
      const ok = await save("driverlogs", { driverId: id, date, km: Number(km) || 0, petrol: Number(petrol) || 0, photos });
      if (ok) {
        toast();
        setKm("");
        setPetrol("");
        setFiles({});
        setFormKey((k) => k + 1); // clears the file inputs
      }
    } catch (e) {
      toast((e as Error).message, true);
    }
    setBusy(false);
  }

  return (
    <Section title={t("alog")}>
      <form key={formKey} onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <select value={id} onChange={(e) => setDriverId(e.target.value)}>
          {data.drivers.map((d) => <option key={d.id} value={d.id}>🚗 {d.name}</option>)}
        </select>
        <div className="row" style={{ marginTop: 8 }}>
          <input type="number" min={0} step={0.1} value={km} onChange={(e) => setKm(e.target.value)} placeholder={t("km")} />
          <input type="number" min={0} value={petrol} onChange={(e) => setPetrol(e.target.value)} placeholder={t("fuel")} />
        </div>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ marginTop: 8 }} />
        <div className="row wrap">
          {SLOTS.map(([k, label]) => (
            <div key={k}>
              <label>{t(label)}</label>
              <input type="file" accept="image/*" onChange={(e) => setFiles((x) => ({ ...x, [k]: e.target.files?.[0] }))} />
            </div>
          ))}
        </div>
        <button className="p full" style={{ marginTop: 10 }} disabled={busy || !data.drivers.length}>{busy ? t("upl") : t("add")}</button>
      </form>
    </Section>
  );
}

function FineForm() {
  const { data, t, save, toast } = useStore();
  const [driverId, setDriverId] = useState("");
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState(false);
  const id = driverId || data.drivers[0]?.id || "";

  async function submit() {
    if (!id || !Number(amount)) return toast(t("need"), true);
    if (await save("fines", { driverId: id, date, amount: Number(amount), note, paid })) {
      toast();
      setAmount("");
      setNote("");
      setPaid(false);
    }
  }

  return (
    <Section title={t("fadd")}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <select value={id} onChange={(e) => setDriverId(e.target.value)}>
          {data.drivers.map((d) => <option key={d.id} value={d.id}>🚗 {d.name}</option>)}
        </select>
        <div className="row" style={{ marginTop: 8 }}>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t("amount")} />
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("fdesc")} style={{ marginTop: 8 }} maxLength={500} />
        <label className="check"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> {t("fpaid")}</label>
        <button className="p full" style={{ marginTop: 10 }} disabled={!data.drivers.length}>{t("add")}</button>
      </form>
    </Section>
  );
}
