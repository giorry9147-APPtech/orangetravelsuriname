"use client";
import { useState } from "react";

// Publiek, standalone reisaanvraag-formulier (geen login). Bedoeld om op de
// eigen website te embedden via een iframe (zie /webform voor de snippet).
// Post naar /api/public/intake → 'webform'-gesprek in de unified inbox + AI-antwoord.

const EMPTY = { name: "", contact: "", destination: "", travel_dates: "", pax: "", budget: "", message: "", company: "" };

export default function PublicIntakeForm() {
  const [f, setF] = useState(EMPTY);
  const [state, setState] = useState("idle"); // idle | sending | done | error
  const [reply, setReply] = useState(null);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim() || (!f.message.trim() && !f.destination.trim())) {
      setError("Vul je naam en je reiswens in.");
      return;
    }
    setState("sending");
    setError("");
    try {
      const r = await fetch("/api/public/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error || "Er ging iets mis. Probeer het later opnieuw.");
        setState("error");
        return;
      }
      setReply(data.reply);
      setState("done");
    } catch {
      setError("Geen verbinding. Probeer het later opnieuw.");
      setState("error");
    }
  }

  return (
    <div style={wrap}>
      <div className="card" style={{ width: "100%", maxWidth: 560 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <div className="logo" style={{ width: 40, height: 40, borderRadius: 10 }}>O</div>
          <div>
            <b style={{ fontSize: 16 }}>Orange Travel Suriname</b>
            <div className="muted" style={{ fontSize: 12 }}>Vraag vrijblijvend je reis aan — je krijgt direct antwoord</div>
          </div>
        </div>

        {state === "done" ? (
          <div>
            <div className="banner" style={{ background: "#e7f7ee", borderColor: "#a7e0c0", color: "#0f6b3e" }}>
              ✅ Bedankt, {f.name}! Je aanvraag is binnen. {reply ? "Onze reisassistent antwoordt hieronder alvast:" : "Een medewerker neemt snel contact op."}
            </div>
            {reply && (
              <div className="card" style={{ background: "#fff8f1", borderColor: "#ffd9b0", whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                <div className="muted" style={{ fontSize: 11, marginBottom: 6 }}>🤖 Reisassistent</div>
                {reply}
              </div>
            )}
            <button className="btn ghost sm mt" onClick={() => { setF(EMPTY); setReply(null); setState("idle"); }}>
              Nog een aanvraag
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="field">
              <label>Naam *</label>
              <input value={f.name} onChange={set("name")} placeholder="Voor- en achternaam" />
            </div>
            <div className="field">
              <label>E-mail of telefoon</label>
              <input value={f.contact} onChange={set("contact")} placeholder="zodat we je kunnen bereiken" />
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div className="field" style={{ flex: "1 1 240px" }}>
                <label>Bestemming / tour *</label>
                <input value={f.destination} onChange={set("destination")} placeholder="bv. Galibi, Kabalebo, binnenland" />
              </div>
              <div className="field" style={{ flex: "1 1 160px" }}>
                <label>Reisdata / periode</label>
                <input value={f.travel_dates} onChange={set("travel_dates")} placeholder="bv. half mei" />
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div className="field" style={{ flex: "1 1 120px" }}>
                <label>Aantal personen</label>
                <input type="number" min="1" value={f.pax} onChange={set("pax")} placeholder="2" />
              </div>
              <div className="field" style={{ flex: "1 1 160px" }}>
                <label>Budget (optioneel)</label>
                <input value={f.budget} onChange={set("budget")} placeholder="bv. €2500 p.p." />
              </div>
            </div>
            <div className="field">
              <label>Je vraag of wensen</label>
              <textarea value={f.message} onChange={set("message")} style={{ height: 90 }} placeholder="Vertel wat je zoekt…" />
            </div>

            {/* Honeypot tegen bots — verborgen voor mensen */}
            <input
              value={f.company}
              onChange={set("company")}
              name="company"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
            />

            {error && <div className="banner" style={{ background: "#fdecec", borderColor: "#f5b5b5", color: "#a12020" }}>{error}</div>}

            <button className="btn" type="submit" disabled={state === "sending"} style={{ width: "100%", justifyContent: "center" }}>
              {state === "sending" ? <><span className="spinner" /> Versturen…</> : "Verstuur aanvraag →"}
            </button>
            <div className="muted" style={{ fontSize: 11, textAlign: "center", marginTop: 10 }}>
              Je gegevens gebruiken we alleen om je reisaanvraag te beantwoorden.
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const wrap = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  padding: 24,
  background: "var(--bg)",
};
