"use client";
import { useEffect, useState } from "react";
import { USER_ROLES, type UserRole } from "@/lib/constants";
import type { UserRow } from "@/lib/types";
import { request, useStore } from "../store";
import { Section, Table } from "../ui";

export function Users() {
  const { t, toast, user: me } = useStore();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [form, setForm] = useState({ username: "", name: "", role: "STAFF" as UserRole, password: "" });

  const load = () => request<UserRow[]>("/api/users").then(setUsers).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    try {
      await request("/api/users", { method: "POST", body: JSON.stringify(form) });
      setForm({ username: "", name: "", role: "STAFF", password: "" });
      toast();
      load();
    } catch (e) {
      toast((e as Error).message, true);
    }
  }

  async function update(id: string, body: Partial<{ role: UserRole; active: boolean; password: string }>) {
    try {
      await request(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      toast();
      load();
    } catch (e) {
      toast((e as Error).message, true);
    }
  }

  function resetPassword(u: UserRow) {
    const pw = window.prompt(`${t("newpass")} – ${u.username} (min 8)`);
    if (pw) update(u.id, { password: pw });
  }

  return (
    <div>
      <Section title={`👤 ${t("adduser")}`}>
        <form onSubmit={(e) => { e.preventDefault(); create(); }}>
          <div className="row">
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder={t("username")} autoComplete="off" required />
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("name")} required />
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>
              {USER_ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
            </select>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={t("pass")} autoComplete="new-password" minLength={8} required />
          </div>
          <button className="p full" style={{ marginTop: 10 }}>{t("add")}</button>
        </form>
      </Section>
      <Section title={t("users2")}>
        <Table
          head={[t("username"), t("name"), t("urole"), t("lastlogin"), ""]}
          rows={users.map((u) => [
            <b key="u">{u.username}</b>,
            u.name,
            <select key="r" value={u.role} disabled={u.id === me.id} onChange={(e) => update(u.id, { role: e.target.value as UserRole })}>
              {USER_ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
            </select>,
            u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString(t("loc")) : "—",
            <span key="a" className="nowrap">
              <button className="sm" onClick={() => resetPassword(u)}>🔑 {t("setpass")}</button>{" "}
              {u.id !== me.id && (
                <button className={`sm pill ${u.active ? "ok" : "bad"}`} onClick={() => update(u.id, { active: !u.active })}>
                  {u.active ? t("active") : t("inactive")}
                </button>
              )}
            </span>,
          ])}
        />
      </Section>
    </div>
  );
}
