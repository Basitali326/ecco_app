"use client";
import { useState } from "react";
import { thisMonth } from "@/lib/dates";
import { TransportReport } from "../reports";
import { useStore } from "../store";
import { Banner, MonthInput } from "../ui";

export function Transport() {
  const { t, print } = useStore();
  const [month, setMonth] = useState(thisMonth());
  return (
    <div>
      <Banner>
        <b>🚐 {t("trn2")}</b>
        <div className="tb">
          <MonthInput value={month} onChange={setMonth} />
          <button className="p light" onClick={() => print(t("trn2"), month, <TransportReport month={month} />)}>{t("prep")}</button>
        </div>
      </Banner>
      <TransportReport month={month} />
    </div>
  );
}
