"use client";
import { useState } from "react";
import { today } from "@/lib/dates";
import { HoursReport } from "../reports";
import { useStore } from "../store";
import { Banner } from "../ui";

export function Hours() {
  const { t, print } = useStore();
  const [date, setDate] = useState(today());
  return (
    <div>
      <Banner>
        <b>{t("htitle")}</b>
        <div className="tb">
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className="p light" onClick={() => print(t("htitle"), date, <HoursReport date={date} print />)}>{t("prep")}</button>
        </div>
      </Banner>
      <HoursReport date={date} />
    </div>
  );
}
