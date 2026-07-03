"use client";
import { useState } from "react";

export default function LoginPage() {
  const [f, setF] = useState({ email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    const data = await r.json();
    setBusy(false);
    if (r.ok) {
      const next = new URLSearchParams(window.location.search).get("next") || "/";
      window.location.href = next;
    } else {
      setErr(data.error || "Inloggen mislukt");
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bg)" }}>
      <div className="card" style={{ width: 380, padding: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <div style={{ width: 44, height: 44, borderRadius: 11, background: "linear-gradient(135deg,#ff7a2e,#e8590c)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 22 }}>O</div>
          <div>
            <b style={{ fontSize: 16 }}>Orange Travel</b>
            <div className="muted" style={{ fontSize: 12 }}>Booking Suite · inloggen</div>
          </div>
        </div>
        <form onSubmit={submit}>
          <div className="field">
            <label>E-mail</label>
            <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoFocus required />
          </div>
          <div className="field">
            <label>Wachtwoord</label>
            <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          </div>
          {err && <div className="banner" style={{ marginBottom: 12 }}>{err}</div>}
          <button className="btn" type="submit" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
            {busy ? <span className="spinner" /> : "Inloggen"}
          </button>
        </form>
      </div>
    </div>
  );
}
