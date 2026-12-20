"use client";
import { useState } from "react";
import { dataUrlToBlob, uploadFile, type Folder } from "@/lib/upload";
import { request, useStore } from "../store";
import { Section } from "../ui";

type Rec = Record<string, unknown>;
const ORDER = ["staff", "drivers", "bookings", "driverlogs", "fines", "expenses", "attendance", "docs"] as const;
const BATCH = 25;

const isDataImage = (v: unknown): v is string => typeof v === "string" && v.startsWith("data:image/");

/** Re-uploads an embedded base64 image from the old app; drops anything else. */
async function moveImage(v: unknown, folder: Folder, name: string): Promise<string> {
  if (!isDataImage(v)) return "";
  return uploadFile(folder, await dataUrlToBlob(v), name, { maxSide: 1600, quality: 0.8 });
}

async function convert(c: (typeof ORDER)[number], r: Rec): Promise<Rec | null> {
  const name = String(r.name ?? r.client ?? r.label ?? "file");
  switch (c) {
    case "staff":
      return {
        ...r,
        role: ["Cleaner", "Supervisor", "Admin", "Owner"].includes(String(r.role)) ? r.role : "Cleaner",
        photo: await moveImage(r.photo, "staff", name),
      };
    case "drivers":
      return { ...r, photo: await moveImage(r.photo, "drivers", name) };
    case "bookings": {
      const photos: string[] = [];
      for (const p of (r.photos as unknown[]) ?? []) {
        const path = await moveImage(p, "bookings", name);
        if (path) photos.push(path);
      }
      return {
        ...r,
        photos,
        type: ["Home", "Villa", "Office", "Other"].includes(String(r.type)) ? r.type : "Other",
        hours: Number(r.hours) || 1, workers: (r.workers as unknown[]) ?? [], driver: r.driver ?? null };
    }
    case "driverlogs": {
      const src = (r.photos as Rec) ?? {};
      const photos: Rec = {};
      for (const k of ["m", "e", "p", "b"]) {
        const path = await moveImage(src[k], "logs", `log-${k}`);
        if (path) photos[k] = path;
      }
      return { ...r, photos };
    }
    case "docs": {
      const url = await moveImage(r.data, "docs", String(r.label || "document"));
      return url ? { id: r.id, ownerId: r.ownerId, label: r.label ?? "", url } : null;
    }
    default:
      return r;
  }
}

export function Import() {
  const { t, refresh, toast } = useStore();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const add = (line: string) => setLog((l) => [...l, line]);

  async function run() {
    if (!file) return;
    setBusy(true);
    setLog([]);
    let backup: Record<string, Rec[]>;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      toast("Invalid file", true);
      setBusy(false);
      return;
    }
    let failed = 0;
    for (const c of ORDER) {
      const items = Array.isArray(backup[c]) ? backup[c].filter((x) => x && typeof x === "object" && x.id) : [];
      if (!items.length) continue;
      let saved = 0;
      for (let i = 0; i < items.length; i += BATCH) {
        const converted: Rec[] = [];
        for (const item of items.slice(i, i + BATCH)) {
          try {
            const r = await convert(c, item);
            if (r) converted.push(r);
          } catch (e) {
            failed++;
            add(`⚠ ${c} ${String(item.id)}: ${(e as Error).message}`);
          }
        }
        try {
          const res = await request<{ saved: number; errors: { index: number; error: string }[] }>("/api/import", {
            method: "POST",
            body: JSON.stringify({ collection: c, items: converted }),
          });
          saved += res.saved;
          failed += res.errors.length;
          res.errors.forEach((er) => add(`⚠ ${c} ${String(converted[er.index]?.id)}: ${er.error}`));
        } catch (e) {
          failed += converted.length;
          add(`⚠ ${c}: ${(e as Error).message}`);
        }
        add(`… ${c}: ${Math.min(i + BATCH, items.length)} / ${items.length}`);
      }
      add(`✅ ${c}: ${saved}`);
    }
    await refresh();
    add(failed ? `${t("imperr")}: ${failed}` : t("impdone"));
    toast(failed ? t("imperr") : t("impdone"), failed > 0);
    setBusy(false);
  }

  return (
    <Section title={`⬆ ${t("imp2")}`}>
      <p className="mut">{t("impnote")}</p>
      <label>{t("impfile")}</label>
      <input type="file" accept=".json,application/json" onChange={(e) => setFile(e.target.files?.[0] ?? null)} disabled={busy} />
      <button className="p full" style={{ marginTop: 10 }} disabled={!file || busy} onClick={run}>
        {busy ? t("loading") : t("impstart")}
      </button>
      {log.length > 0 && <pre className="log">{log.join("\n")}</pre>}
    </Section>
  );
}
