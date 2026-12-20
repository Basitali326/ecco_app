"use client";
import { useState } from "react";
import { money, monthTotals } from "@/lib/calc";
import { thisMonth, today } from "@/lib/dates";
import { useStore } from "../store";
import { DelBtn, MonthInput } from "../ui";

export function Finance() {
  const { data, t, save, remove, toast } = useStore();
  const [month, setMonth] = useState(thisMonth());
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const m = monthTotals(data, month);

  async function add() {
    if (!label.trim() || !Number(amount)) return toast(t("need"), true);
    if (await save("expenses", { label, amount: Number(amount), date })) {
      toast();
      setLabel("");
      setAmount("");
    }
  }

  return (
    <div>
      <label>{t("month")}</label>
      <MonthInput value={month} onChange={setMonth} />
      <div className="g3" style={{ marginTop: 10 }}>
        <div className="card"><div className="mut">{t("income")}</div><div className="big" style={{ color: "var(--ok)" }}>{money(m.income, t)}</div></div>
        <div className="card"><div className="mut">{t("pending")}</div><div className="big">{money(m.pending, t)}</div></div>
        <div className="card">
          <div className="mut">{t("exp")}</div>
          <div className="big" style={{ color: "var(--bad)" }}>{money(m.totalCost, t)}</div>
          <div className="mut">{t("sal")} {money(m.salaries, t)} · {t("pet")} {money(m.petrol, t)} · {t("oth")} {money(m.other, t)}</div>
        </div>
        <div className="card"><div className="mut">{t("net")}</div><div className="big" style={{ color: m.net >= 0 ? "var(--ok)" : "var(--bad)" }}>{money(m.net, t)}</div></div>
      </div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <b>{t("oth")}</b>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("elabel")} style={{ marginTop: 8 }} maxLength={200} />
        <div className="row" style={{ marginTop: 8 }}>
          <input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t("amount")} />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <button className="p full" style={{ margin: "8px 0" }}>{t("add")}</button>
        {m.expenses.map((e) => (
          <div key={e.id} className="card x">
            <div><b>{e.label}</b><div className="mut">{e.date}</div></div>
            <div className="end"><span className="price">{money(e.amount, t)}</span><br /><DelBtn onClick={() => remove("expenses", e.id)} /></div>
          </div>
        ))}
      </form>
    </div>
  );
}
