"use client";
import { useState } from "react";
import { thisMonth, today } from "@/lib/dates";
import { OwnerReport } from "../reports";
import { useStore } from "../store";
import { Banner, MonthInput } from "../ui";

export function download(name: string, data: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Reports() {
  const { data, t, print } = useStore();
  const [month, setMonth] = useState(thisMonth());
  return (
    <div>
      <Banner>
        <b>{t("ownr")}</b>
        <div className="tb">
          <MonthInput value={month} onChange={setMonth} />
          <button className="p light" onClick={() => print(t("ownr"), month, <OwnerReport month={month} />)}>{t("prep")}</button>
          <button className="light" onClick={() => download(`ECOO-backup-${today()}.json`, JSON.stringify(data), "application/json")}>
            {t("backup")}
          </button>
        </div>
      </Banner>
      <OwnerReport month={month} />
    </div>
  );
}
