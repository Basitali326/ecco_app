"use client";
import { useState } from "react";
import { ATTENDANCE_TYPES, type AttendanceType } from "@/lib/constants";
import { people } from "@/lib/calc";
import { thisMonth, today } from "@/lib/dates";
import { AttendanceReport } from "../reports";
import { useStore } from "../store";
import { ATT_TYPES, Banner, MonthInput, Section } from "../ui";

export function Attendance() {
  const { data, t, save, toast } = useStore();
  const [month, setMonth] = useState(thisMonth());
  const list = people(data);
  const [pkey, setPkey] = useState("");
  const [type, setType] = useState<AttendanceType>("P");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const key = pkey || list[0]?.key || "";

  async function add() {
    const p = list.find((x) => x.key === key);
    if (!p || !date) return toast(t("need"), true);
    if (await save("attendance", { pkey: p.key, personId: p.id, personName: p.name, kind: p.kind, date, type, note })) {
      toast();
      setNote("");
    }
  }

  return (
    <div>
      <Banner>
        <b>🗓 {t("attn2")}</b>
        <div className="tb"><MonthInput value={month} onChange={setMonth} /></div>
      </Banner>
      <Section title={t("aadd")}>
        <form onSubmit={(e) => { e.preventDefault(); add(); }}>
          <select value={key} onChange={(e) => setPkey(e.target.value)}>
            {list.map((p) => <option key={p.key} value={p.key}>{p.kind === "d" ? "🚗" : "👷"} {p.name}</option>)}
          </select>
          <div className="row" style={{ marginTop: 8 }}>
            <select value={type} onChange={(e) => setType(e.target.value as AttendanceType)}>
              {ATTENDANCE_TYPES.map((k) => <option key={k} value={k}>{t(ATT_TYPES[k][0])}</option>)}
            </select>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notes")} style={{ marginTop: 8 }} maxLength={500} />
          <button className="p full" style={{ marginTop: 10 }} disabled={!list.length}>{t("add")}</button>
        </form>
      </Section>
      <AttendanceReport month={month} />
    </div>
  );
}
