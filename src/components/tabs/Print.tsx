"use client";
import { useState } from "react";
import { byDateTime } from "@/lib/calc";
import { today } from "@/lib/dates";
import { AttendanceReport, DaySheet, DriversReport, HoursReport, OwnerReport, TeamList, TransportReport } from "../reports";
import { useStore } from "../store";
import { Banner, Section } from "../ui";
import { download } from "./Reports";

export function PrintTab() {
  const { data, t, can, print, lang } = useStore();
  const [date, setDate] = useState(today());
  const month = date.slice(0, 7);
  const dayTitle = new Date(`${date}T00:00`).toLocaleDateString(t("loc"), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  function saveDay() {
    // Print the sheet, then save the rendered HTML as a standalone file.
    print(t("dsch"), dayTitle, <DaySheet date={date} />);
    setTimeout(() => {
      const sheet = document.getElementById("print-sheet");
      if (!sheet) return;
      const css = Array.from(document.styleSheets)
        .map((s) => { try { return Array.from(s.cssRules).map((r) => r.cssText).join("\n"); } catch { return ""; } })
        .join("\n");
      const html = `<!doctype html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><meta charset="utf-8"><title>ECOO ${date}</title><style>${css}</style><body class="saved">${sheet.outerHTML.replace(/src="\//g, `src="${location.origin}/`)}</body></html>`;
      download(`ECOO-schedule-${date}.html`, html, "text/html");
    }, 100);
  }

  function exportCsv() {
    const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["Date", "Time", "Client", "Phone", "Type", "Address", "Tasks", "Hours", "Rate AED", "Total AED", "Payment", "Status", "Cleaners", "Driver", "Notes"]].concat(
      [...data.bookings].sort(byDateTime).map((b) => [
        b.date, b.time, b.client, b.phone, b.type, b.address, b.tasks.join("; "), String(b.hours), String(b.rate), String(b.total),
        b.pay || "Not paid", b.done ? "Done" : "Pending", b.workers.map((w) => w.name).join("; "), b.driver?.name ?? "", b.notes,
      ]),
    );
    download(`ECOO-clients-${today()}.csv`, "﻿" + rows.map((r) => r.map(q).join(",")).join("\n"), "text/csv");
  }

  const manager = can("MANAGER");
  return (
    <div>
      <Banner><b>🖨 {t("ptitle")}</b></Banner>
      <Section title={t("dsch")}>
        <label>{t("pdate")}</label>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <div className="tb" style={{ marginTop: 12 }}>
          <button className="p" onClick={() => print(t("dsch"), dayTitle, <DaySheet date={date} />)}>{t("pday")}</button>
          <button onClick={saveDay}>{t("sday")}</button>
        </div>
      </Section>
      <Section title={`📊 ${t("rep").replace("\n", " ")}`}>
        <div className="stack">
          <button className="p" onClick={() => print(t("htitle"), date, <HoursReport date={date} print />)}>{t("phrs")}</button>
          {manager && <button className="p" onClick={() => print(t("ownr"), month, <OwnerReport month={month} />)}>{t("pown")}</button>}
          {manager && <button className="p" onClick={() => print(t("staff"), today(), <TeamList />)}>{t("pteam")}</button>}
          <button className="p" onClick={() => print(t("attn2"), month, <AttendanceReport month={month} print />)}>{t("pabs")}</button>
          <button className="p" onClick={() => print(t("trn2"), month, <TransportReport month={month} />)}>{t("ptrn")}</button>
          {manager && <button className="p" onClick={() => print(t("drivers"), month, <DriversReport month={month} print />)}>{t("pdrv")}</button>}
        </div>
      </Section>
      <Section title={`⬇ ${t("xall")}`}>
        <button className="full" onClick={exportCsv}>{t("xall")}</button>
      </Section>
    </div>
  );
}
