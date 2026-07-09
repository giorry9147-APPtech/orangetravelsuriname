"use client";
import { useEffect, useState } from "react";

const EMPTY = { name: "", type: "", duration: "", price_per_person_usd: 0, min_pax: 1, highlights: "", includes: "", season: "" };

export default function TripsPage() {
  const [trips, setTrips] = useState([]);
  const [editing, setEditing] = useState(null); // trip object, or {} for new

  async function load() {
    const r = await fetch("/api/trips", { cache: "no-store" });
    setTrips(await r.json());
  }
  useEffect(() => {
    load();
  }, []);

  async function toggleActive(t) {
    await fetch(`/api/trips/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !t.active }),
    });
    load();
  }

  async function remove(t) {
    if (!confirm(`"${t.name}" verwijderen? Dit kan niet ongedaan gemaakt worden.`)) return;
    await fetch(`/api/trips/${t.id}`, { method: "DELETE" });
    load();
  }

  return (
    <>
      <div className="topbar">
        <h1>Trips &amp; Tourcatalogus</h1>
        <button className="btn sm" onClick={() => setEditing({ ...EMPTY })}>+ Trip</button>
      </div>
      <div className="content">
        <div className="banner" style={{ background: "#eef6ff", borderColor: "#bfdbfe", color: "#1e40af" }}>
          Deze catalogus is de kennisbank van de AI-chatbox. Alleen <b>actieve</b> trips worden door de AI
          gebruikt om klanten te beantwoorden — wijzigingen hier zijn direct zichtbaar voor de agent.
        </div>

        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Trip</th>
                <th>Type</th>
                <th>Duur</th>
                <th>Prijs p.p.</th>
                <th>Min. pax</th>
                <th>Seizoen</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {trips.map((t) => (
                <tr key={t.id}>
                  <td><b>{t.name}</b></td>
                  <td>{t.type}</td>
                  <td>{t.duration}</td>
                  <td>${Number(t.price_per_person_usd).toLocaleString()}</td>
                  <td>{t.min_pax}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{t.season}</td>
                  <td>
                    <span className={`pill ${t.active ? "green" : "red"}`}>
                      <span className="dot" /> {t.active ? "actief" : "inactief"}
                    </span>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 5 }}>
                      <button className="btn ghost sm" onClick={() => setEditing(t)}>Bewerk</button>
                      <button className="btn ghost sm" onClick={() => toggleActive(t)} title={t.active ? "Verberg voor AI" : "Toon aan AI"}>
                        {t.active ? "Deactiveer" : "Activeer"}
                      </button>
                      <button className="btn ghost sm" onClick={() => remove(t)}>Verwijder</button>
                    </div>
                  </td>
                </tr>
              ))}
              {trips.length === 0 && (
                <tr><td colSpan={8} className="muted">Nog geen trips. Klik op "+ Trip" om te beginnen.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {editing && (
        <TripForm trip={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </>
  );
}

function TripForm({ trip, onClose, onSaved }) {
  const isNew = !trip.id;
  const [f, setF] = useState(trip);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    const body = {
      ...f,
      price_per_person_usd: Number(f.price_per_person_usd) || 0,
      min_pax: Number(f.min_pax) || 1,
    };
    if (isNew) {
      await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      await fetch(`/api/trips/${trip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }
    onSaved();
  }

  return (
    <div style={overlay} onClick={onClose}>
      <div className="card" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
        <h3>{isNew ? "Nieuwe trip" : "Trip bewerken"}</h3>
        <div className="field"><label>Naam</label><input value={f.name} onChange={set("name")} /></div>
        <div className="grid cols-2">
          <div className="field"><label>Type</label><input value={f.type} onChange={set("type")} placeholder="bv. Natuur / regenwoud" /></div>
          <div className="field"><label>Duur</label><input value={f.duration} onChange={set("duration")} placeholder="bv. 2 dagen / 1 nacht" /></div>
        </div>
        <div className="grid cols-2">
          <div className="field"><label>Prijs p.p. (USD)</label><input type="number" value={f.price_per_person_usd} onChange={set("price_per_person_usd")} /></div>
          <div className="field"><label>Min. pax</label><input type="number" value={f.min_pax} onChange={set("min_pax")} /></div>
        </div>
        <div className="field"><label>Seizoen</label><input value={f.season} onChange={set("season")} placeholder="bv. Hele jaar; beste in feb-apr" /></div>
        <div className="field"><label>Hoogtepunten (gescheiden door ;)</label><textarea rows={2} value={f.highlights} onChange={set("highlights")} /></div>
        <div className="field"><label>Inclusief (gescheiden door ,)</label><textarea rows={2} value={f.includes} onChange={set("includes")} /></div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn ghost sm" onClick={onClose}>Annuleer</button>
          <button className="btn sm" onClick={submit} disabled={!f.name}>{isNew ? "Aanmaken" : "Opslaan"}</button>
        </div>
      </div>
    </div>
  );
}

const overlay = { position: "fixed", inset: 0, background: "rgba(0,0,0,.35)", display: "grid", placeItems: "center", zIndex: 50 };
