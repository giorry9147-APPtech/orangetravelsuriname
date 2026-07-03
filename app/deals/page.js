"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const STATUS_PILL = { aanvraag: "blue", offerte: "amber", factuur: "orange", voucher: "green", reservering: "green" };
const FLOW = ["aanvraag", "offerte", "factuur", "voucher", "reservering"];

export default function DealsPage() {
  const [deals, setDeals] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const router = useRouter();

  async function load() {
    const r = await fetch("/api/deals", { cache: "no-store" });
    setDeals(await r.json());
  }
  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <div className="topbar">
        <h1>Deals &amp; Documenten</h1>
        <button className="btn sm" onClick={() => setShowNew(true)}>+ Nieuwe deal</button>
      </div>
      <div className="content">
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Klant</th>
                <th>Bestemming</th>
                <th>Data</th>
                <th>Pax</th>
                <th>Status in flow</th>
                <th style={{ textAlign: "right" }}>Totaal</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((d) => (
                <tr key={d.id} className="click" onClick={() => router.push(`/deals/${d.id}`)}>
                  <td className="muted">{d.id}</td>
                  <td><b>{d.customer_name}</b></td>
                  <td>{d.destination}</td>
                  <td>{d.travel_dates}</td>
                  <td>{d.pax}</td>
                  <td>
                    <div className="flow">
                      {FLOW.map((s, i) => {
                        const cur = FLOW.indexOf(d.status);
                        const cls = i < cur ? "done" : i === cur ? "cur" : "";
                        return <span key={s} className={`step ${cls}`}>{s}</span>;
                      })}
                    </div>
                  </td>
                  <td style={{ textAlign: "right" }}>{d.total > 0 ? `$${d.total.toLocaleString()}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showNew && <NewDeal onClose={() => setShowNew(false)} onCreated={(id) => router.push(`/deals/${id}`)} />}
    </>
  );
}

function NewDeal({ onClose, onCreated }) {
  const [f, setF] = useState({ customer_name: "", destination: "", travel_dates: "", pax: 2, budget: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit() {
    const r = await fetch("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    const data = await r.json();
    onCreated(data.id);
  }
  return (
    <div style={overlay} onClick={onClose}>
      <div className="card" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
        <h3>Nieuwe deal</h3>
        <div className="field"><label>Klant</label><input value={f.customer_name} onChange={set("customer_name")} /></div>
        <div className="field"><label>Bestemming</label><input value={f.destination} onChange={set("destination")} /></div>
        <div className="grid cols-2">
          <div className="field"><label>Reisdata</label><input value={f.travel_dates} onChange={set("travel_dates")} /></div>
          <div className="field"><label>Pax</label><input type="number" value={f.pax} onChange={set("pax")} /></div>
        </div>
        <div className="field"><label>Budget</label><input value={f.budget} onChange={set("budget")} /></div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn ghost sm" onClick={onClose}>Annuleer</button>
          <button className="btn sm" onClick={submit} disabled={!f.customer_name}>Aanmaken</button>
        </div>
      </div>
    </div>
  );
}

const overlay = { position: "fixed", inset: 0, background: "rgba(0,0,0,.35)", display: "grid", placeItems: "center", zIndex: 50 };
