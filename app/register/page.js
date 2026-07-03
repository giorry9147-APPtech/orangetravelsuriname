"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const STATUS_PILL = { aanvraag: "blue", offerte: "amber", factuur: "orange", voucher: "green", reservering: "green" };
const LABELS = {
  binnenloper: { text: "🟠 Binnenloper", cls: "orange" },
  vip: { text: "⭐ VIP", cls: "blue" },
  groep: { text: "👥 Groep", cls: "amber" },
};

const COLS = [
  ["id", "#"],
  ["customer_name", "Klant"],
  ["channel", "Kanaal"],
  ["label", "Label"],
  ["destination", "Bestemming"],
  ["travel_dates", "Reisdata"],
  ["pax", "Pax"],
  ["status", "Status"],
  ["payment_status", "Betaling"],
  ["terms_signed", "Voorwaarden"],
  ["total", "Totaal (USD)"],
];

export default function RegisterPage() {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState("");
  const router = useRouter();

  async function load() {
    const r = await fetch("/api/register", { cache: "no-store" });
    setRows(await r.json());
  }
  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = query.toLowerCase();
    return rows.filter(
      (r) =>
        !term ||
        (r.customer_name || "").toLowerCase().includes(term) ||
        (r.destination || "").toLowerCase().includes(term) ||
        (r.status || "").toLowerCase().includes(term) ||
        (r.label || "").toLowerCase().includes(term)
    );
  }, [rows, query]);

  function exportCsv() {
    const header = COLS.map(([, l]) => l).join(";");
    const lines = filtered.map((r) =>
      COLS.map(([k]) => {
        let v = r[k];
        if (k === "terms_signed") v = v ? "ondertekend" : "nee";
        if (k === "total") v = v ? Math.round(v) : 0;
        return `"${String(v ?? "").replace(/"/g, '""')}"`;
      }).join(";")
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orange-travel-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="topbar">
        <h1>ONLINE — Klantenregister</h1>
        <button className="btn sm" onClick={exportCsv}>⬇ Exporteer CSV (Excel)</button>
      </div>
      <div className="content">
        <div className="banner" style={{ background: "#eef6ff", borderColor: "#bfdbfe", color: "#1e40af" }}>
          Dit register vervangt de losse Excel-sheet: alle klanten en boekingen staan hier centraal en
          altijd actueel. Exporteer naar CSV (opent in Excel) wanneer je een offline kopie nodig hebt.
        </div>

        <div className="card">
          <div className="between mb">
            <input
              placeholder="Zoek op klant, bestemming, status of label…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ maxWidth: 360 }}
            />
            <span className="muted" style={{ fontSize: 13 }}>{filtered.length} van {rows.length} records</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>{COLS.map(([, l]) => <th key={l}>{l}</th>)}</tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="click" onClick={() => router.push(`/deals/${r.id}`)}>
                    <td className="muted">{r.id}</td>
                    <td><b>{r.customer_name}</b><div className="muted" style={{ fontSize: 11 }}>{r.customer_contact}</div></td>
                    <td><span className="chan">{r.channel || "—"}</span></td>
                    <td>{r.label && LABELS[r.label] ? <span className={`pill ${LABELS[r.label].cls}`} style={{ fontSize: 10 }}>{LABELS[r.label].text}</span> : "—"}</td>
                    <td>{r.destination || "—"}</td>
                    <td>{r.travel_dates || "—"}</td>
                    <td>{r.pax}</td>
                    <td><span className={`pill ${STATUS_PILL[r.status] || ""}`}>{r.status}</span></td>
                    <td><span className={`pill ${r.payment_status === "betaald" ? "green" : "amber"}`}>{r.payment_status || "open"}</span></td>
                    <td>{r.terms_signed ? "✓" : "—"}</td>
                    <td>{r.total > 0 ? `$${Math.round(r.total).toLocaleString()}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
