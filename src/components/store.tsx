"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { atLeast, type Collection, type UserRole } from "@/lib/constants";
import { translator, type Lang, type T } from "@/lib/i18n";
import type { AppData, SessionUser } from "@/lib/types";

interface PrintJob { title: string; subtitle: string; body: ReactNode; dir: "ltr" | "rtl" }

interface Store {
  data: AppData;
  user: SessionUser;
  lang: Lang;
  t: T;
  toggleLang(): void;
  can(min: UserRole): boolean;
  /** Create or update; returns the saved record or null on failure (a toast is shown). */
  save<R = unknown>(c: Collection, record: object): Promise<R | null>;
  patch(c: Collection, id: string, body: object): Promise<boolean>;
  remove(c: Collection, id: string, ask?: boolean): Promise<boolean>;
  refresh(): Promise<void>;
  toast(msg?: string, bad?: boolean): void;
  print(title: string, subtitle: string, body: ReactNode): void;
  printJob: PrintJob | null;
}

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

async function request<R>(url: string, init?: RequestInit): Promise<R> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Not signed in");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const issues = Array.isArray(body.issues) ? ` (${body.issues.slice(0, 2).join(", ")})` : "";
    throw new Error((body.error ?? `Error ${res.status}`) + issues);
  }
  return body as R;
}

export function StoreProvider({ user, initial, children }: { user: SessionUser; initial: AppData; children: ReactNode }) {
  const [data, setData] = useState<AppData>(initial);
  const [lang, setLang] = useState<Lang>("en");
  const [toastMsg, setToast] = useState<{ m: string; bad: boolean; n: number } | null>(null);
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const t = useMemo(() => translator(lang), [lang]);

  useEffect(() => {
    const saved = localStorage.getItem("eco_lang");
    if (saved === "ar" || saved === "en") setLang(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const toast = useCallback(
    (m?: string, bad = false) => {
      setToast({ m: m ?? t("saved"), bad, n: Date.now() });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), bad ? 4000 : 1900);
    },
    [t],
  );

  const refresh = useCallback(async () => {
    try {
      setData(await request<AppData>("/api/data"));
    } catch (e) {
      toast((e as Error).message || t("neterr"), true);
    }
  }, [toast, t]);

  // Pick up changes made on other devices when the app comes back to the foreground.
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  const upsertLocal = useCallback((c: Collection, rec: { id: string }) => {
    setData((d) => {
      const list = d[c] as { id: string }[];
      const i = list.findIndex((x) => x.id === rec.id);
      const next = i >= 0 ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec];
      return { ...d, [c]: next };
    });
  }, []);

  const save = useCallback(
    async <R,>(c: Collection, record: object): Promise<R | null> => {
      try {
        const rec = await request<R & { id: string }>(`/api/records/${c}`, { method: "POST", body: JSON.stringify(record) });
        upsertLocal(c, rec);
        // Attendance is keyed by person+day on the server; reload so replaced rows disappear.
        if (c === "attendance") void refresh();
        return rec;
      } catch (e) {
        toast((e as Error).message || t("fail"), true);
        return null;
      }
    },
    [upsertLocal, refresh, toast, t],
  );

  const patch = useCallback(
    async (c: Collection, id: string, body: object) => {
      try {
        const rec = await request<{ id: string }>(`/api/records/${c}/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        upsertLocal(c, rec);
        return true;
      } catch (e) {
        toast((e as Error).message || t("fail"), true);
        return false;
      }
    },
    [upsertLocal, toast, t],
  );

  const remove = useCallback(
    async (c: Collection, id: string, ask = true) => {
      if (ask && !window.confirm(t("delc"))) return false;
      try {
        await request(`/api/records/${c}/${encodeURIComponent(id)}`, { method: "DELETE" });
        setData((d) => ({ ...d, [c]: (d[c] as { id: string }[]).filter((x) => x.id !== id) }));
        if (c === "staff" || c === "drivers") void refresh(); // cascades: docs, logs, fines, attendance
        return true;
      } catch (e) {
        toast((e as Error).message || t("fail"), true);
        return false;
      }
    },
    [refresh, toast, t],
  );

  const print = useCallback(
    (title: string, subtitle: string, body: ReactNode) => setPrintJob({ title, subtitle, body, dir: lang === "ar" ? "rtl" : "ltr" }),
    [lang],
  );

  // Print once the sheet has rendered, then clear it.
  useEffect(() => {
    if (!printJob) return;
    const id = setTimeout(() => {
      window.print();
      setPrintJob(null);
    }, 300); // give photos a moment to load
    return () => clearTimeout(id);
  }, [printJob]);

  const store: Store = {
    data,
    user,
    lang,
    t,
    toggleLang: () =>
      setLang((l) => {
        const n = l === "en" ? "ar" : "en";
        localStorage.setItem("eco_lang", n);
        return n;
      }),
    can: (min) => atLeast(user.role, min),
    save,
    patch,
    remove,
    refresh,
    toast,
    print,
    printJob,
  };

  return (
    <Ctx.Provider value={store}>
      {children}
      {toastMsg && (
        <div key={toastMsg.n} className={`toast${toastMsg.bad ? " bad" : ""}`} role="status">
          {toastMsg.m}
        </div>
      )}
    </Ctx.Provider>
  );
}

/** JSON helper for screens that call non-record APIs (users, import). */
export { request };
