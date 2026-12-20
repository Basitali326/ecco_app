"use client";
// Report views shared by the tabs (interactive) and the print sheet (read-only).
import { Fragment } from "react";
import { byDateDesc, byDateTime, drivenBy, hasWorker, inMonth, money, monthTotals, people, r1, roster, sm } from "@/lib/calc";
import { iso, parseIso, today } from "@/lib/dates";
import { TASK_KEY } from "@/lib/i18n";
import type { AppData, Booking, Driver, DriverLog } from "@/lib/types";
import { useStore } from "./store";
import { ATT_TYPES, AttChip, Avatar, DelBtn, Kpi, PayBadge, Photo, Section, Table } from "./ui";

const OK = "var(--ok)";
const BAD = "var(--bad)";

// ───────────── Hours ─────────────

function weekDays(ref: string) {
  const d = parseIso(ref);
  const k = (d.getDay() + 6) % 7; // Monday first
  return [0, 1, 2, 3, 4, 5, 6].map((i) => iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - k + i)));
}

export function HoursReport({ date, print }: { date: string; print?: boolean }) {
  const { data, t } = useStore();
  const staff = roster(data);
  const days = weekDays(date);
  const mo = date.slice(0, 7);
  const loc = t("loc");

  const hrs = (p: { id: string; name: string }, f: (d: string) => boolean): [number, number] => {
    const j = data.bookings.filter((b) => hasWorker(b, p) && f(b.date));
    return [sm(j.filter((b) => b.done), (b) => b.hours), sm(j.filter((b) => !b.done), (b) => b.hours)];
  };
  const fm = (a: [number, number]) =>
    a[0] || a[1] ? (
      <>
        <b>{r1(a[0])}{t("h")}</b>
        {a[1] ? <small className="mut"> (+{r1(a[1])}{t("h")})</small> : null}
      </>
    ) : "—";

  const totals = days.map((x) => {
    let a = 0, b = 0;
    staff.forEach((p) => {
      const h = hrs(p, (y) => y === x);
      a += h[0];
      b += h[1];
    });
    return [a, b] as [number, number];
  });

  return (
    <>
      <Section title={`⏱ ${t("tsh")}`}>
        <p className="mut" style={{ margin: "0 0 8px" }}>{t("tnote")}</p>
        <Table
          head={["#", t("name"), t("phone"), t("tday"), t("twk"), t("month")]}
          rows={staff.map((p, i) => [
            i + 1,
            <b key="n">{p.name}</b>,
            p.phone || "—",
            fm(hrs(p, (x) => x === date)),
            fm(hrs(p, (x) => days.includes(x))),
            fm(hrs(p, (x) => x.slice(0, 7) === mo)),
          ])}
        />
        <h3 style={{ marginTop: 16 }}>{t("twgrid")}</h3>
        <Table
          head={[t("name"), ...days.map((x) => parseIso(x).toLocaleDateString(loc, { weekday: "short", day: "numeric" })), t("total")]}
          rows={[
            ...staff.map((p) => {
              const c = days.map((x) => hrs(p, (y) => y === x));
              return [<b key="n">{p.name}</b>, ...c.map(fm), fm([sm(c, (a) => a[0]), sm(c, (a) => a[1])])];
            }),
            ...(staff.length
              ? [[<b key="t">{t("total")}</b>, ...totals.map(fm), fm([sm(totals, (a) => a[0]), sm(totals, (a) => a[1])])]]
              : []),
          ]}
        />
      </Section>
      <Section title={`📋 ${t("djob")} · ${mo}`}>
        {staff.length
          ? staff.map((p) => {
              const j = data.bookings.filter((b) => inMonth(b.date, mo) && hasWorker(b, p)).sort(byDateTime);
              return (
                <details key={p.id} open={print} style={{ margin: "8px 0" }}>
                  <summary>
                    <b>{p.name}</b> · {r1(sm(j.filter((b) => b.done), (b) => b.hours))}{t("h")} · {j.length} {t("jobs")}
                  </summary>
                  <Table
                    head={[t("date"), t("time"), t("client"), t("hours"), ""]}
                    rows={j.map((b) => [b.date, b.time, b.client, `${b.hours}${t("h")}`, b.done ? "✅" : "⏳"])}
                  />
                </details>
              );
            })
          : "—"}
      </Section>
    </>
  );
}

// ───────────── Owner dashboard ─────────────

export function OwnerReport({ month }: { month: string }) {
  const { data, t } = useStore();
  const m = monthTotals(data, month);
  const bk = m.bk;
  const dn = bk.filter((b) => b.done);
  const hours = sm(dn, (b) => b.hours);

  const clients: Record<string, { n: string; p: string; j: number; h: number; s: number }> = {};
  data.bookings.forEach((b) => {
    const k = (b.phone || b.client || "").trim().toLowerCase();
    const o = (clients[k] ??= { n: b.client, p: b.phone || "—", j: 0, h: 0, s: 0 });
    o.j++;
    o.h += b.hours;
    if (b.done) o.s += b.total;
  });
  const types: Record<string, { j: number; h: number; s: number }> = {};
  bk.forEach((b) => {
    const o = (types[b.type] ??= { j: 0, h: 0, s: 0 });
    o.j++;
    o.h += b.hours;
    o.s += b.total;
  });
  const days: Record<string, { j: number; h: number; i: number; p: number }> = {};
  bk.forEach((b) => {
    const o = (days[b.date] ??= { j: 0, h: 0, i: 0, p: 0 });
    o.j++;
    o.h += b.hours;
    if (b.done) o.i += b.total;
    else o.p += b.total;
  });
  const max = Math.max(1, ...Object.values(days).map((o) => o.i + o.p));

  return (
    <>
      <div className="g3">
        <Kpi label={t("income")} value={money(m.income, t)} color={OK} />
        <Kpi label={t("net")} value={money(m.net, t)} color={m.net >= 0 ? OK : BAD} />
        <Kpi label={t("jobs")} value={`${dn.length} / ${bk.length}`} />
        <Kpi label={t("hours")} value={`${r1(hours)}${t("h")}`} />
        <Kpi label={t("avg")} value={hours ? r1(m.income / hours) : 0} />
        <Kpi label={t("ncl")} value={Object.keys(clients).length} />
      </div>
      <Section title={`👷 ${t("wtab")}`}>
        <Table
          head={["#", t("name"), t("phone"), t("role"), t("jobs"), t("hdone"), t("hsch")]}
          rows={roster(data).map((p, i) => {
            const j = bk.filter((b) => hasWorker(b, p));
            return [
              i + 1, <b key="n">{p.name}</b>, p.phone || "—", t(p.role), j.length,
              `${r1(sm(j.filter((b) => b.done), (b) => b.hours))}${t("h")}`,
              `${r1(sm(j.filter((b) => !b.done), (b) => b.hours))}${t("h")}`,
            ];
          })}
        />
      </Section>
      <Section title={`🚗 ${t("drivers")}`}>
        <Table
          head={["#", t("name"), t("phone"), t("vehicle"), t("trips"), t("pet"), t("sal")]}
          rows={data.drivers.map((d, i) => [
            i + 1, <b key="n">{d.name}</b>, d.phone || "—", d.vehicle || "—",
            bk.filter((b) => drivenBy(b, d)).length,
            money(sm(data.driverlogs.filter((l) => l.driverId === d.id && inMonth(l.date, month)), (l) => l.petrol), t),
            money(d.salary, t),
          ])}
        />
      </Section>
      <Section title={`⭐ ${t("ctab")}`}>
        <Table
          head={["#", t("client"), t("phone"), t("jobs"), t("hours"), t("spent")]}
          rows={Object.values(clients)
            .sort((a, b) => b.s - a.s || b.j - a.j)
            .slice(0, 10)
            .map((o, i) => [i + 1, <b key="n">{o.n}</b>, o.p, o.j, `${r1(o.h)}${t("h")}`, money(o.s, t)])}
        />
      </Section>
      <PaymentsTable bookings={bk} />
      <Section title={`🏠 ${t("ttab")}`}>
        <Table
          head={[t("type"), t("jobs"), t("hours"), t("aed")]}
          rows={Object.entries(types).map(([k, o]) => [t(k), o.j, `${r1(o.h)}${t("h")}`, money(o.s, t)])}
        />
      </Section>
      <Section title={`📅 ${t("dytab")}`}>
        <Table
          head={[t("date"), t("jobs"), t("hours"), t("income"), t("pending"), ""]}
          rows={Object.keys(days)
            .sort()
            .map((k) => {
              const o = days[k];
              return [
                k, o.j, `${r1(o.h)}${t("h")}`, money(o.i, t), money(o.p, t),
                <div key="bar" className="bar" style={{ width: `${Math.round(((o.i + o.p) / max) * 100)}%` }} />,
              ];
            })}
        />
      </Section>
    </>
  );
}

function PaymentsTable({ bookings }: { bookings: Booking[] }) {
  const { t } = useStore();
  const o: Record<string, [number, number]> = { Cash: [0, 0], Visa: [0, 0], "": [0, 0] };
  bookings.forEach((b) => {
    const r = o[b.pay || ""] ?? o[""];
    r[0]++;
    r[1] += b.total;
  });
  const nm: Record<string, string> = { Cash: "payC", Visa: "payV", "": "payN" };
  return (
    <Section title={`💳 ${t("ptab")}`}>
      <Table head={[t("pay"), t("jobs"), t("aed")]} rows={Object.keys(o).map((k) => [<b key="k">{t(nm[k])}</b>, o[k][0], <b key="v">{money(o[k][1], t)}</b>])} />
    </Section>
  );
}

// ───────────── Drivers ─────────────

const PHOTO_LABEL = { m: "🌅", e: "🌇", p: "⛽", b: "🧾" } as const;
export function LogPhotos({ log }: { log: DriverLog }) {
  const keys = (["m", "e", "p", "b"] as const).filter((k) => log.photos[k]);
  if (!keys.length) return <>—</>;
  return <>{keys.map((k) => <Photo key={k} path={log.photos[k]!} label={PHOTO_LABEL[k]} />)}</>;
}

export function DriversReport({ month, onEdit, print }: { month: string; onEdit?: (d: Driver) => void; print?: boolean }) {
  const { data, t, remove, patch } = useStore();
  const logs = data.driverlogs.filter((l) => inMonth(l.date, month));
  const unpaid = sm(data.fines.filter((f) => !f.paid), (f) => f.amount);
  const tk = sm(logs, (l) => l.km);
  const tp = sm(logs, (l) => l.petrol);

  return (
    <>
      <div className="g3">
        <Kpi label={t("drivers")} value={data.drivers.length} />
        <Kpi label={t("km")} value={`${r1(tk)} km`} />
        <Kpi label={t("fuel")} value={money(tp, t)} color={BAD} />
        <Kpi label={t("ufn")} value={money(unpaid, t)} color={unpaid ? BAD : undefined} />
      </div>
      <Section title={`🚗 ${t("dsum")}`}>
        <Table
          head={["#", "", t("name"), t("phone"), t("plate"), t("trips"), t("km"), t("fuel"), t("slr"), ...(print ? [] : [""])]}
          rows={data.drivers.map((d, i) => {
            const l = logs.filter((x) => x.driverId === d.id);
            return [
              i + 1, <Avatar key="a" path={d.photo} />, <b key="n">🚗 {d.name}</b>, d.phone || "—",
              <span key="v" className="tag">{d.vehicle || "—"}</span>,
              data.bookings.filter((b) => inMonth(b.date, month) && drivenBy(b, d)).length,
              <b key="k">{r1(sm(l, (x) => x.km))} km</b>, <b key="p">{money(sm(l, (x) => x.petrol), t)}</b>, money(d.salary, t),
              ...(print ? [] : [
                <span key="act" className="nowrap">
                  {onEdit && <button className="sm" onClick={() => onEdit(d)}>✏️</button>}{" "}
                  <DelBtn onClick={() => remove("drivers", d.id)} />
                </span>,
              ]),
            ];
          })}
        />
      </Section>
      <Section title={`📋 ${t("llog")}`}>
        <Table
          head={[t("date"), t("drivers"), t("km"), t("fuel"), t("phs"), ...(print ? [] : [""])]}
          rows={[...logs].sort(byDateDesc).map((x) => [
            x.date, `🚗 ${x.driverName}`, `${x.km} km`, money(x.petrol, t),
            <span key="ph" className="wrap-cell"><LogPhotos log={x} /></span>,
            ...(print ? [] : [<DelBtn key="d" onClick={() => remove("driverlogs", x.id)} />]),
          ])}
        />
      </Section>
      <Section title={`🚨 ${t("fines")}`}>
        <Table
          head={[t("date"), t("drivers"), t("fdesc"), t("aed"), t("fsts"), ...(print ? [] : [""])]}
          rows={[...data.fines].sort(byDateDesc).map((x) => [
            x.date, `🚗 ${x.driverName}`, <span key="n" className="wrap-cell">{x.note || "—"}</span>, <b key="a">{money(x.amount, t)}</b>,
            print ? (x.paid ? `✅ ${t("fpaid")}` : `⏳ ${t("ufn")}`) : (
              <button key="p" className={`sm pill ${x.paid ? "ok" : "bad"}`} onClick={() => patch("fines", x.id, { paid: !x.paid })}>
                {x.paid ? `✅ ${t("fpaid")}` : `⏳ ${t("ufn")}`}
              </button>
            ),
            ...(print ? [] : [<DelBtn key="d" onClick={() => remove("fines", x.id)} />]),
          ])}
        />
      </Section>
    </>
  );
}

/** One driver's month: jobs, petrol records, fines, attendance. */
export function DriverFile({ driver: d, month }: { driver: Driver; month: string }) {
  const { data, t } = useStore();
  const jobs = data.bookings.filter((b) => inMonth(b.date, month) && drivenBy(b, d)).sort(byDateTime);
  const logs = data.driverlogs.filter((l) => l.driverId === d.id && inMonth(l.date, month)).sort(byDateDesc);
  const fines = data.fines.filter((f) => f.driverId === d.id).sort(byDateDesc);
  const att = data.attendance.filter((x) => x.pkey === `d:${d.id}` && inMonth(x.date, month)).sort((a, b) => a.date.localeCompare(b.date));
  const km = sm(logs, (x) => x.km);
  const pet = sm(logs, (x) => x.petrol);
  const unp = sm(fines.filter((x) => !x.paid), (x) => x.amount);
  const absent = att.filter((x) => x.type === "A").length;

  return (
    <div>
      <div className="mut">📞 {d.phone || "—"} · {t("slr")}: <b>{money(d.salary, t)}</b></div>
      <div className="g3" style={{ marginTop: 10 }}>
        <Kpi small label={t("km")} value={`${r1(km)} km`} />
        <Kpi small label={t("fuel")} value={money(pet, t)} color={BAD} />
        <Kpi small label={t("dtrips")} value={jobs.length} />
        <Kpi small label={t("dhrs")} value={`${r1(sm(jobs, (b) => b.hours))}${t("h")}`} />
        <Kpi small label={t("ufn")} value={money(unp, t)} color={unp ? BAD : undefined} />
        <Kpi small label={t("attn2")} value={att.length ? (absent ? `${absent} ${t("atA")}` : att.length) : "—"} />
      </div>
      <h3>🚐 {t("djobs")}</h3>
      <Table
        head={[t("date"), t("client"), t("pck"), t("tcl"), t("hours"), ""]}
        rows={jobs.map((b) => [
          <Fragment key="d">{b.date}<br /><b>{b.time}</b></Fragment>,
          <Fragment key="c"><b>{b.client}</b><br />{b.phone}</Fragment>,
          <span key="a" className="wrap-cell">📍 {b.address || "—"}</span>,
          <span key="w" className="wrap-cell">{b.workers.map((w) => `👷 ${w.name}`).join("\n") || "—"}</span>,
          `${b.hours}${t("h")}`, b.done ? "✅" : "⏳",
        ])}
      />
      <h3 style={{ marginTop: 14 }}>⛽ {t("llog")}</h3>
      <Table
        head={[t("date"), t("km"), t("fuel"), t("phs")]}
        rows={logs.map((x) => [x.date, `${x.km} km`, <b key="p">{money(x.petrol, t)}</b>, <span key="ph" className="wrap-cell"><LogPhotos log={x} /></span>])}
      />
      <h3 style={{ marginTop: 14 }}>🚨 {t("fines")}</h3>
      <Table
        head={[t("date"), t("fdesc"), t("aed"), t("fsts")]}
        rows={fines.map((x) => [x.date, x.note || "—", <b key="a">{money(x.amount, t)}</b>, x.paid ? `✅ ${t("fpaid")}` : `⏳ ${t("ufn")}`])}
      />
      <h3 style={{ marginTop: 14 }}>🗓 {t("attn2")}</h3>
      <div style={{ lineHeight: 2 }}>
        {att.length ? att.map((x) => <span key={x.id} style={{ marginInlineEnd: 10 }}><AttChip k={x.type} /> {x.date.slice(8)}</span>) : "—"}
      </div>
    </div>
  );
}

// ───────────── Attendance ─────────────

export function AttendanceReport({ month, print }: { month: string; print?: boolean }) {
  const { data, t, remove } = useStore();
  const P = people(data);
  const L = data.attendance.filter((x) => inMonth(x.date, month));
  const dim = new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate();
  const days = Array.from({ length: dim }, (_, i) => i + 1);
  const cnt = (key: string, k?: string) => L.filter((x) => x.pkey === key && (!k || x.type === k)).length;
  const td = today();

  return (
    <>
      <div className="g3">
        <Kpi label={t("atA")} value={L.filter((x) => x.type === "A").length} color={BAD} />
        <Kpi label={t("atS")} value={L.filter((x) => x.type === "S").length} color="#e08a00" />
        <Kpi label={t("atL")} value={L.filter((x) => x.type === "L").length} color="#1a8cff" />
        <Kpi label={t("abst")} value={data.attendance.filter((x) => x.date === td && x.type === "A").length} />
      </div>
      <Section title={`📋 ${t("asum")}`}>
        <Table
          head={["#", t("name"), t("role"), t("phone"), "P", "A", "S", "L", "T", t("total")]}
          rows={P.map((p, i) => [
            i + 1, <b key="n">{p.name}</b>, p.kind === "d" ? `🚗 ${t("drv")}` : `👷 ${t("Cleaner")}`, p.phone || "—",
            cnt(p.key, "P") || "—", cnt(p.key, "A") || "—", cnt(p.key, "S") || "—", cnt(p.key, "L") || "—", cnt(p.key, "T") || "—",
            <b key="t">{cnt(p.key)}</b>,
          ])}
        />
        <p className="mut" style={{ margin: "8px 0 0" }}>
          {(Object.keys(ATT_TYPES) as (keyof typeof ATT_TYPES)[]).map((k) => (
            <span key={k} style={{ marginInlineEnd: 12 }}><AttChip k={k} /> {t(ATT_TYPES[k][0])}</span>
          ))}
        </p>
      </Section>
      <Section title={`🗓 ${t("agrid")}`}>
        <div className="tscroll">
          <table className="grid">
            <thead>
              <tr><th className="sticky">{t("name")}</th>{days.map((d) => <th key={d}>{d}</th>)}</tr>
            </thead>
            <tbody>
              {P.length ? P.map((p) => (
                <tr key={p.key}>
                  <td className="sticky"><b>{p.name}</b></td>
                  {days.map((d) => {
                    const r = L.find((x) => x.pkey === p.key && x.date === `${month}-${String(d).padStart(2, "0")}`);
                    return <td key={d} className="c">{r ? <AttChip k={r.type} /> : ""}</td>;
                  })}
                </tr>
              )) : <tr><td>—</td></tr>}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title={t("llog")}>
        <Table
          head={[t("date"), t("name"), t("atype"), t("notes"), ...(print ? [] : [""])]}
          rows={[...L].sort(byDateDesc).map((x) => [
            x.date, `${x.kind === "d" ? "🚗" : "👷"} ${x.personName}`,
            <Fragment key="ty"><AttChip k={x.type} /> {t(ATT_TYPES[x.type][0])}</Fragment>, x.note,
            ...(print ? [] : [<DelBtn key="d" onClick={() => remove("attendance", x.id)} />]),
          ])}
        />
      </Section>
    </>
  );
}

// ───────────── Transport ─────────────

export function TransportReport({ month }: { month: string }) {
  const { data, t } = useStore();
  const L = data.bookings.filter((b) => inMonth(b.date, month) && (b.driver || b.workers.length)).sort(byDateTime);
  const find = (b: Booking) => (b.driver ? data.drivers.find((d) => drivenBy(b, d)) : undefined);
  const driverCount = new Set(L.filter((b) => b.driver).map((b) => b.driver!.name.toLowerCase())).size;

  return (
    <>
      <div className="g3">
        <Kpi label={t("trps")} value={L.length} />
        <Kpi label={t("drivers")} value={driverCount} />
      </div>
      <Section title={`🚐 ${t("trn2")}`}>
        <Table
          head={["#", t("date"), t("drv"), t("tcl"), t("client"), t("pck"), t("hours"), ""]}
          rows={L.map((b, i) => {
            const d = find(b);
            return [
              i + 1,
              <Fragment key="d">{b.date}<br /><b>{b.time}</b></Fragment>,
              b.driver ? (
                <Fragment key="dr">
                  <b>🚗 {b.driver.name}</b>
                  {d?.vehicle && <><br /><span className="tag">{d.vehicle}</span></>}
                  {d?.phone && <><br />📞 {d.phone}</>}
                </Fragment>
              ) : "—",
              <span key="w" className="wrap-cell">{b.workers.map((w) => `👷 ${w.name}`).join("\n") || "—"}</span>,
              <Fragment key="c"><b>{b.client}</b><br />{b.phone}</Fragment>,
              <span key="a" className="wrap-cell">📍 {b.address || "—"}</span>,
              `${b.hours}${t("h")}`,
              b.done ? "✅" : "⏳",
            ];
          })}
        />
      </Section>
    </>
  );
}

// ───────────── Team list & daily sheet ─────────────

export function TeamList() {
  const { data, t } = useStore();
  return (
    <Section title={`👥 ${t("staff")}`}>
      <Table
        head={["", t("name"), t("role"), t("phone"), t("nat"), t("sjd"), t("vx"), t("slr")]}
        rows={data.staff.map((p) => [
          <Avatar key="a" path={p.photo} />, <b key="n">{p.name}</b>, t(p.role), p.phone || "—",
          p.nat || "—", p.joined || "—", p.visa || "—", money(p.salary, t),
        ])}
      />
    </Section>
  );
}

export function DaySheet({ date }: { date: string }) {
  const { data, t } = useStore();
  const rows = data.bookings.filter((b) => b.date === date).sort((a, b) => a.time.localeCompare(b.time));
  if (!rows.length) return <p className="empty-sheet">{t("nob")}</p>;
  return (
    <>
      <Table
        head={["#", t("time"), t("client"), t("addr"), t("tasks"), t("hours"), t("aed")]}
        rows={rows.map((b, i) => [
          i + 1,
          <b key="t">{b.time}</b>,
          <Fragment key="c"><b>{b.client}</b><br />{b.phone}</Fragment>,
          <Fragment key="a">{b.address || "—"}<br /><small>{t(b.type)}</small></Fragment>,
          <span key="k" className="wrap-cell">
            {b.tasks.map((x) => t(TASK_KEY[x] ?? x)).join("، ") || "—"}
            {b.notes && <><br /><i>{b.notes}</i></>}
            {b.workers.length > 0 && <><br />👷 {b.workers.map((w) => w.name).join("، ")}</>}
            {b.driver && <><br />🚗 {b.driver.name}</>}
            <br /><PayBadge pay={b.pay} t={t} />
          </span>,
          `${b.hours}${t("h")}`,
          <b key="v">{b.total}</b>,
        ])}
      />
      <div className="sheet-total">
        <span>{rows.length} · {sm(rows, (b) => b.hours)}{t("h")}</span>
        <span>{t("total")}: {sm(rows, (b) => b.total)} {t("aed")}</span>
      </div>
    </>
  );
}

