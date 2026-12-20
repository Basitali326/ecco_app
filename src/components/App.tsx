"use client";
import { useState } from "react";
import type { UserRole } from "@/lib/constants";
import type { AppData, Booking, Driver, SessionUser } from "@/lib/types";
import { StoreProvider, useStore } from "./store";
import { Attendance } from "./tabs/Attendance";
import { BookingForm } from "./tabs/BookingForm";
import { Drivers } from "./tabs/Drivers";
import { Finance } from "./tabs/Finance";
import { Hours } from "./tabs/Hours";
import { Import } from "./tabs/Import";
import { PrintTab } from "./tabs/Print";
import { Reports } from "./tabs/Reports";
import { Schedule } from "./tabs/Schedule";
import { Team } from "./tabs/Team";
import { Transport } from "./tabs/Transport";
import { Users } from "./tabs/Users";

type Tab = "sched" | "newb" | "team" | "drivers" | "hours" | "fin" | "rep" | "attn" | "trn" | "prnt" | "users" | "imp";

// [tab, dictionary key, minimum role]
const TABS: [Tab, string, UserRole][] = [
  ["newb", "newb", "STAFF"],
  ["team", "team2", "MANAGER"],
  ["drivers", "drvt", "MANAGER"],
  ["hours", "hrs", "STAFF"],
  ["fin", "fin", "MANAGER"],
  ["rep", "rep", "MANAGER"],
  ["attn", "attn", "STAFF"],
  ["trn", "trn", "STAFF"],
  ["prnt", "prnt", "STAFF"],
  ["users", "users", "OWNER"],
  ["imp", "imp", "OWNER"],
  ["sched", "sched", "STAFF"],
];

export default function App({ user, initial }: { user: SessionUser; initial: AppData }) {
  return (
    <StoreProvider user={user} initial={initial}>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const { data, t, toggleLang, can, user, printJob } = useStore();
  const [tab, setTab] = useState<Tab>("sched");
  const [editing, setEditing] = useState<Booking | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [editDriver, setEditDriver] = useState<Driver | null>(null);

  const go = (next: Tab) => {
    if (next === "newb") {
      setEditing(null);
      setFormKey((k) => k + 1);
    }
    setTab(next);
    window.scrollTo(0, 0);
  };

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <>
      <div className="wrap app">
        <header>
          <div className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.webp" alt="ECOO Cleaning Services" />
          </div>
          <div className="hdr-btns">
            <button onClick={toggleLang}>{t("lang")}</button>
            <button onClick={signOut} title={user.name}>{t("signout")}</button>
          </div>
          <div className="stats">
            <div className="stat"><b>{data.bookings.length}</b><span>{t("bk")}</span></div>
          </div>
        </header>
        {tab === "sched" && <button className="p full nb" onClick={() => go("newb")}>{t("nbb")}</button>}
        <nav className="tabs">
          {TABS.filter(([, , min]) => can(min)).map(([k, label]) => (
            <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)}>
              <span>{t(label)}</span>
            </button>
          ))}
        </nav>

        <main>
          {tab === "sched" && <Schedule onEdit={(b) => { setEditing(b); setFormKey((k) => k + 1); setTab("newb"); window.scrollTo(0, 0); }} />}
          {tab === "newb" && <BookingForm key={formKey} editing={editing} onDone={() => { setEditing(null); setTab("sched"); }} />}
          {tab === "team" && <Team key={editDriver?.id ?? "team"} editDriver={editDriver} onEdited={() => setEditDriver(null)} />}
          {tab === "drivers" && <Drivers onEditDriver={(d) => { setEditDriver(d); setTab("team"); window.scrollTo(0, 0); }} />}
          {tab === "hours" && <Hours />}
          {tab === "fin" && <Finance />}
          {tab === "rep" && <Reports />}
          {tab === "attn" && <Attendance />}
          {tab === "trn" && <Transport />}
          {tab === "prnt" && <PrintTab />}
          {tab === "users" && <Users />}
          {tab === "imp" && <Import />}
        </main>
      </div>

      {printJob && (
        <div id="print-sheet" className="sh" dir={printJob.dir}>
          <div className="hd">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="lg"><img src="/logo.webp" alt="" /></div>
            <div>
              <h2>ECOO Cleaning Services</h2>
              <p>{printJob.title} · {printJob.subtitle}</p>
            </div>
          </div>
          <div className="rb">{printJob.body}</div>
          <div className="sg">
            <div>{t("sig")}</div>
            <div>{t("gen")}: {new Date().toLocaleDateString("en-GB")}</div>
          </div>
        </div>
      )}
    </>
  );
}
