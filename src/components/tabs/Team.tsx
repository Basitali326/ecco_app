"use client";
import { useState } from "react";
import { MAX_DOCS_PER_PERSON, STAFF_ROLES, fileUrl, type StaffRole } from "@/lib/constants";
import { daysUntil, money, sm } from "@/lib/calc";
import { today } from "@/lib/dates";
import { uploadFile } from "@/lib/upload";
import type { Driver, Staff } from "@/lib/types";
import { useStore } from "../store";
import { Avatar, DelBtn, Field, Photo, Table } from "../ui";

type Group = "" | "Cleaner" | "drv" | "Admin" | "Owner";
const isCleaner = (p: Staff) => !p.role || p.role === "Cleaner" || p.role === "Supervisor";

export function Team({ editDriver, onEdited }: { editDriver: Driver | null; onEdited: () => void }) {
  const { data, t } = useStore();
  const [group, setGroup] = useState<Group>(editDriver ? "drv" : "");
  const [editing, setEditing] = useState<Staff | Driver | null>(editDriver);
  const [formOpen, setFormOpen] = useState(!!editDriver);
  const [docsFor, setDocsFor] = useState<string | null>(null);

  const tiles: [Group, string, string, number, string][] = [
    ["Cleaner", "🧹", t("tcl"), data.staff.filter(isCleaner).length, "#e3f4ff"],
    ["drv", "🚗", t("drivers"), data.drivers.length, "#e6f8ec"],
    ["Admin", "🧑‍💼", t("tad"), data.staff.filter((p) => p.role === "Admin").length, "#fff4dc"],
    ["Owner", "👑", t("towner"), data.staff.filter((p) => p.role === "Owner").length, "#efe7ff"],
  ];
  const titles: Record<string, string> = { Cleaner: `🧹 ${t("tcl")}`, drv: `🚗 ${t("drivers")}`, Admin: `🧑‍💼 ${t("tad")}`, Owner: `👑 ${t("towner")}` };

  if (!group) {
    return (
      <div className="tiles">
        {tiles.map(([k, ic, label, n, bg]) => (
          <button key={k} className="tile" style={{ background: bg }} onClick={() => { setGroup(k); window.scrollTo(0, 0); }}>
            <span style={{ fontSize: 44 }}>{ic}</span>
            <b>{label}</b>
            <span className="tag">{n}</span>
          </button>
        ))}
      </div>
    );
  }

  const startEdit = (p: Staff | Driver) => {
    setEditing(p);
    setFormOpen(true);
    window.scrollTo(0, 0);
  };
  const closeForm = () => {
    setEditing(null);
    setFormOpen(false);
    onEdited();
  };

  return (
    <div>
      <button onClick={() => { setGroup(""); closeForm(); }}>{t("tback")}</button>
      <h2>{titles[group]}</h2>
      <details className="card" open={formOpen} onToggle={(e) => setFormOpen((e.target as HTMLDetailsElement).open)}>
        <summary className="sum">➕ {group === "drv" ? t("adrv") : t("staff")}</summary>
        {formOpen && (
          <PersonForm
            key={editing?.id ?? "new"}
            kind={group === "drv" ? "drivers" : "staff"}
            group={group}
            person={editing}
            onSaved={closeForm}
          />
        )}
      </details>
      {group === "drv" ? (
        <DriverTable onEdit={startEdit} onDocs={setDocsFor} />
      ) : (
        <StaffTable group={group} onEdit={startEdit} onDocs={setDocsFor} />
      )}
      {docsFor && <DocsModal ownerId={docsFor} onClose={() => setDocsFor(null)} />}
    </div>
  );
}

function visaCell(visa: string) {
  const ex = visa ? daysUntil(visa, today()) : null;
  const color = ex === null ? "inherit" : ex < 0 ? "var(--bad)" : ex <= 30 ? "#e08a00" : "var(--ok)";
  return <span style={{ color, fontWeight: 700 }}>{visa || "—"}{ex !== null && ex < 0 ? " ⚠" : ""}</span>;
}

function StaffTable({ group, onEdit, onDocs }: { group: Group; onEdit: (p: Staff) => void; onDocs: (id: string) => void }) {
  const { data, t, remove } = useStore();
  const list = data.staff.filter((p) => (group === "Cleaner" ? isCleaner(p) : p.role === group));
  return (
    <div className="card">
      <Table
        head={["", t("name"), t("phone"), t("nat"), t("sjd"), t("vx"), t("area"), t("emg"), t("slr"), t("notes"), ""]}
        rows={list.map((p) => [
          <Avatar key="a" path={p.photo} size={52} />,
          <span key="n"><b>{p.name}</b><br /><span className="tag">{t(p.role)}</span></span>,
          p.phone || "—", p.nat || "—", p.joined || "—", visaCell(p.visa),
          <span key="ar" className="wrap-cell">{p.area || "—"}</span>,
          <span key="em" className="wrap-cell">{p.emg || "—"}</span>,
          <b key="s">{money(p.salary, t)}</b>,
          <span key="no" className="wrap-cell">{p.notes}</span>,
          <span key="act" className="nowrap">
            <button className="sm" onClick={() => onDocs(p.id)}>📎 {data.docs.filter((x) => x.ownerId === p.id).length}</button>{" "}
            <button className="sm" onClick={() => onEdit(p)}>✏️</button>{" "}
            <DelBtn onClick={() => remove("staff", p.id)} />
          </span>,
        ])}
      />
    </div>
  );
}

function DriverTable({ onEdit, onDocs }: { onEdit: (d: Driver) => void; onDocs: (id: string) => void }) {
  const { data, t, remove } = useStore();
  return (
    <div className="card">
      <Table
        head={["", t("name"), t("phone"), t("plate"), t("nat"), t("sjd"), t("vx"), t("area"), t("emg"), t("slr"), t("fines"), t("notes"), ""]}
        rows={data.drivers.map((d) => {
          const f = data.fines.filter((x) => x.driverId === d.id);
          const unpaid = sm(f.filter((x) => !x.paid), (x) => x.amount);
          return [
            <Avatar key="a" path={d.photo} size={52} />, <b key="n">🚗 {d.name}</b>, d.phone || "—",
            <span key="v" className="tag">{d.vehicle || "—"}</span>, d.nat || "—", d.joined || "—", visaCell(d.visa),
            <span key="ar" className="wrap-cell">{d.area || "—"}</span>,
            <span key="em" className="wrap-cell">{d.emg || "—"}</span>,
            <b key="s">{money(d.salary, t)}</b>,
            <span key="f">{f.length}{unpaid ? <b style={{ color: "var(--bad)" }}> ({money(unpaid, t)})</b> : null}</span>,
            <span key="no" className="wrap-cell">{d.notes}</span>,
            <span key="act" className="nowrap">
              <button className="sm" onClick={() => onDocs(d.id)}>📎 {data.docs.filter((x) => x.ownerId === d.id).length}</button>{" "}
              <button className="sm" onClick={() => onEdit(d)}>✏️</button>{" "}
              <DelBtn onClick={() => remove("drivers", d.id)} />
            </span>,
          ];
        })}
      />
    </div>
  );
}

function PersonForm({ kind, group, person, onSaved }: {
  kind: "staff" | "drivers"; group: Group; person: Staff | Driver | null; onSaved: () => void;
}) {
  const { data, t, save, toast } = useStore();
  const p = (person ?? {}) as Partial<Staff & Driver>;
  const defaultRole: StaffRole = group === "Admin" || group === "Owner" ? group : "Cleaner";
  const [f, setF] = useState({
    name: p.name ?? "", phone: p.phone ?? "", role: (p.role ?? defaultRole) as StaffRole, salary: p.salary ?? 0,
    vehicle: p.vehicle ?? "", nat: p.nat ?? "", joined: p.joined ?? "", visa: p.visa ?? "", area: p.area ?? "",
    emg: p.emg ?? "", notes: p.notes ?? "", photo: p.photo ?? "",
  });
  const [docs, setDocs] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | number) => setF((x) => ({ ...x, [k]: v }));
  const folder = kind === "staff" ? "staff" : "drivers";
  const roleAllowed = (r: StaffRole) => group === "Cleaner" ? r === "Cleaner" || r === "Supervisor" : r === group;
  const existingDocs = person ? data.docs.filter((d) => d.ownerId === person.id).length : 0;

  async function setPhoto(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      set("photo", await uploadFile(folder, file, f.name || "photo", { maxSide: 400, quality: 0.82 }));
    } catch (e) {
      toast((e as Error).message, true);
    }
    setBusy(false);
  }

  async function submit() {
    if (!f.name.trim()) return toast(t("need"), true);
    setBusy(true);
    const body = kind === "staff"
      ? { ...(person && { id: person.id }), name: f.name, phone: f.phone, role: f.role, salary: Number(f.salary) || 0,
          nat: f.nat, joined: f.joined, visa: f.visa, area: f.area, emg: f.emg, notes: f.notes, photo: f.photo }
      : { ...(person && { id: person.id, petrol: (person as Driver).petrol, days: (person as Driver).days }), name: f.name, phone: f.phone, vehicle: f.vehicle, salary: Number(f.salary) || 0,
          nat: f.nat, joined: f.joined, visa: f.visa, area: f.area, emg: f.emg, notes: f.notes, photo: f.photo };
    const saved = await save<Staff | Driver>(kind, body);
    if (saved) {
      let room = MAX_DOCS_PER_PERSON - existingDocs;
      for (const file of docs) {
        if (room-- <= 0) { toast(t("max10"), true); break; }
        try {
          const url = await uploadFile("docs", file, file.name, { maxSide: 1600, quality: 0.75 });
          await save("docs", { ownerId: saved.id, label: file.name, url });
        } catch (e) {
          toast((e as Error).message, true);
        }
      }
      toast();
      onSaved();
    }
    setBusy(false);
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="row" style={{ marginTop: 10 }}>
        <input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={t("name")} required maxLength={120} />
        <input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder={t("phone")} inputMode="tel" maxLength={40} />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        {kind === "staff" ? (
          <select value={f.role} onChange={(e) => set("role", e.target.value)}>
            {STAFF_ROLES.map((r) => <option key={r} value={r} disabled={!roleAllowed(r)}>{t(r)}</option>)}
          </select>
        ) : (
          <input value={f.vehicle} onChange={(e) => set("vehicle", e.target.value)} placeholder={t("plate")} maxLength={40} />
        )}
        <input type="number" min={0} value={f.salary} onChange={(e) => set("salary", e.target.value)} placeholder={t("salary")} />
      </div>
      <label>{t("spho")}</label>
      <div className="inline">
        {f.photo && <Photo path={f.photo} size={64} round />}
        <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0])} />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <Field label={t("nat")}><input value={f.nat} onChange={(e) => set("nat", e.target.value)} maxLength={60} /></Field>
        <Field label={t("sjd")}><input type="date" value={f.joined} onChange={(e) => set("joined", e.target.value)} /></Field>
      </div>
      <div className="row">
        <Field label={t("vx")}><input type="date" value={f.visa} onChange={(e) => set("visa", e.target.value)} /></Field>
        <Field label={t("area")}><input value={f.area} onChange={(e) => set("area", e.target.value)} maxLength={200} /></Field>
      </div>
      <Field label={t("emg")}><input value={f.emg} onChange={(e) => set("emg", e.target.value)} maxLength={200} /></Field>
      <Field label={t("notes")}><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} /></Field>
      <label>{t("docs")} {existingDocs ? `· ${existingDocs}/${MAX_DOCS_PER_PERSON}` : ""}</label>
      <input
        type="file"
        accept="image/*,application/pdf"
        multiple
        onChange={(e) => setDocs(Array.from(e.target.files ?? []).slice(0, MAX_DOCS_PER_PERSON - existingDocs))}
      />
      <p className="mut">{t("idw")}</p>
      <button className="p full" type="submit" disabled={busy}>{busy ? t("upl") : t("add")}</button>
    </form>
  );
}

function DocsModal({ ownerId, onClose }: { ownerId: string; onClose: () => void }) {
  const { data, t, remove } = useStore();
  const docs = data.docs.filter((d) => d.ownerId === ownerId);
  const owner = [...data.staff, ...data.drivers].find((p) => p.id === ownerId);
  return (
    <div className="overlay modal" onClick={onClose}>
      <div className="sheet-box" onClick={(e) => e.stopPropagation()}>
        <div className="x">
          <b style={{ fontSize: 18 }}>📎 {owner?.name} · {docs.length}/{MAX_DOCS_PER_PERSON}</b>
          <button onClick={onClose} aria-label={t("close")}>✕</button>
        </div>
        <div className="doc-grid">
          {docs.length ? docs.map((d) => (
            <div key={d.id} className="doc">
              {d.url.endsWith(".pdf") ? (
                <a href={fileUrl(d.url)} target="_blank" rel="noopener noreferrer" className="pdf">📄 {t("pdf")}</a>
              ) : (
                <Photo path={d.url} size={140} />
              )}
              <div className="mut small">{d.label}</div>
              <DelBtn onClick={() => remove("docs", d.id)} />
            </div>
          )) : <p className="mut">{t("nodocs")}</p>}
        </div>
      </div>
    </div>
  );
}
