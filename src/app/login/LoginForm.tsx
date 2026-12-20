"use client";
import { useEffect, useState } from "react";
import { translator, type Lang } from "@/lib/i18n";

export default function LoginForm() {
  const [lang, setLang] = useState<Lang>("en");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const t = translator(lang);

  useEffect(() => {
    const saved = localStorage.getItem("eco_lang");
    if (saved === "ar" || saved === "en") setLang(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        window.location.href = "/";
        return;
      }
      const body = await res.json().catch(() => ({}));
      setError(res.status === 401 ? t("wrongu") : body.error ?? t("neterr"));
    } catch {
      setError(t("neterr"));
    }
    setBusy(false);
  }

  return (
    <div className="wrap login">
      <form className="card" onSubmit={submit}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.webp" alt="ECOO Cleaning Services" className="login-logo" />
        <p className="mut center">{t("team")}</p>
        <button
          type="button"
          onClick={() => {
            const n = lang === "en" ? "ar" : "en";
            localStorage.setItem("eco_lang", n);
            setLang(n);
          }}
          style={{ marginBottom: 10 }}
        >
          {t("lang")}
        </button>
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t("username")} autoComplete="username" autoCapitalize="none" required />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("pass")} autoComplete="current-password" required style={{ marginTop: 8 }} />
        <div className="err" role="alert">{error}</div>
        <button className="p full" disabled={busy}>{busy ? "…" : t("enter")}</button>
      </form>
    </div>
  );
}
