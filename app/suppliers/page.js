"use client";
import { useEffect, useState } from "react";

const STATUS = {
  confirmed: { pill: "green", label: "Bevestigd" },
  pending: { pill: "amber", label: "Wacht op antwoord" },
  unknown: { pill: "red", label: "Onbekend" },
  unavailable: { pill: "red", label: "Niet beschikbaar" },
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [toast, setToast] = useState(null);
  const [showNew, setShowNew] = useState(false);

  async function load() {
    const r = await fetch("/api/suppliers", { cache: "no-store" });
    setSuppliers(await r.json());
  }
  useEffect(() => {
    load();
  }, []);

  async function check(s) {
    const r = await fetch(`/api/suppliers/${s.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dates: "gevraagde datum", pax: 2 }),
    });
    const data = await r.json();
    setToast(`📲 WhatsApp-template verstuurd naar ${s.name}: "${data.sentTemplate}"`);
    setTimeout(() => setToast(null), 6000);
    load();
  }

  async function setStatus(s, availability_status) {
    await fetch(`/api/suppliers/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availability_status }),
    });
    load();
  }

  return (
    <>
      <div className="topbar">
        <h1>Beschikbaarheid &amp; Suppliers</h1>
        <button className="btn sm" onClick={() => setShowNew(true)}>+ Supplier</button>
      </div>
      <div className="content">
        {toast && <div className="banner">{toast}</div>}
        <div className="banner" style={{ background: "#eef6ff", borderColor: "#bfdbfe", color: "#1e40af" }}>
          Veel binnenland-lodges hebben geen eigen systeem. De middleware stuurt automatisch een
          vooraf-goedgekeurde <b>WhatsApp-template</b> ("Beschikbaarheid [datum] voor [X pax]?") en logt
          het antwoord terug — dit vervangt het handmatige heen-en-weer.
        </div>

        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Lodge / Supplier</th>
                <th>Type</th>
                <th>Locatie</th>
                <th>Tarief</th>
                <th>Allotment</th>
                <th>Status</th>
                <th>Laatst gecheckt</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => {
                const st = STATUS[s.availability_status] || STATUS.unknown;
                return (
                  <tr key={s.id}>
                    <td>
                      <b>{s.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>{s.whatsapp}</div>
                    </td>
                    <td>{s.type}</td>
                    <td>{s.location}</td>
                    <td>{s.rate_info}</td>
                    <td>{s.allotment}</td>
                    <td><span className={`pill ${st.pill}`}><span className="dot" /> {st.label}</span></td>
                    <td className="muted" style={{ fontSize: 12 }}>{s.last_checked || "—"}</td>
                    <td>
                      <div className="row" style={{ gap: 5 }}>
                        <button className="btn sm" onClick={() => check(s)} title="Stuur WhatsApp-beschikbaarheidscheck">
                          📲 Check
                        </button>
                        {s.availability_status === "pending" && (
                          <>
                            <button className="btn ghost sm" onClick={() => setStatus(s, "confirmed")} title="Markeer als bevestigd">✓</button>
                            <button className="btn ghost sm" onClick={() => setStatus(s, "unavailable")} title="Markeer als vol">✕</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {showNew && <NewSupplier onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
    </>
  );
}

function NewSupplier({ onClose, onCreated }) {
  const [f, setF] = useState({ name: "", type: "Lodge", location: "", whatsapp: "", rate_info: "", allotment: 0, notes: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit() {
    await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    onCreated();
  }
  return (
    <div style={overlay} onClick={onClose}>
      <div className="card" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
        <h3>Nieuwe supplier</h3>
        <div className="field"><label>Naam</label><input value={f.name} onChange={set("name")} /></div>
        <div className="grid cols-2">
          <div className="field"><label>Type</label><input value={f.type} onChange={set("type")} /></div>
          <div className="field"><label>Locatie</label><input value={f.location} onChange={set("location")} /></div>
        </div>
        <div className="field"><label>WhatsApp</label><input value={f.whatsapp} onChange={set("whatsapp")} /></div>
        <div className="grid cols-2">
          <div className="field"><label>Tarief</label><input value={f.rate_info} onChange={set("rate_info")} /></div>
          <div className="field"><label>Allotment</label><input type="number" value={f.allotment} onChange={set("allotment")} /></div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn ghost sm" onClick={onClose}>Annuleer</button>
          <button className="btn sm" onClick={submit} disabled={!f.name}>Aanmaken</button>
        </div>
      </div>
    </div>
  );
}

const overlay = { position: "fixed", inset: 0, background: "rgba(0,0,0,.35)", display: "grid", placeItems: "center", zIndex: 50 };
