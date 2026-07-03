"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const SUGGESTIES = [
  "Wat kost de Galibi schildpadden-tour?",
  "Hebben jullie iets voor 4 personen in juli?",
  "Wat is de beste reistijd voor het binnenland?",
];

export default function WhatsAppDemo() {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [convId, setConvId] = useState(null);
  const [session, setSession] = useState(1);
  const [aiActive, setAiActive] = useState(true);
  const bodyRef = useRef(null);

  const from = `+31 6 24 00 ${String(1000 + session)}`;

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [msgs, typing]);

  async function send(body) {
    const t = (body ?? text).trim();
    if (!t) return;
    setText("");
    setMsgs((m) => [...m, { role: "out", body: t }]);
    setTyping(true);
    try {
      const r = await fetch("/api/whatsapp/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId, from, name: "Demo Klant (WhatsApp)", text: t }),
      });
      const data = await r.json();
      setConvId(data.conversationId);
      setAiActive(data.aiActive);
      if (data.reply) {
        setMsgs((m) => [...m, { role: "in", body: data.reply }]);
      } else {
        setMsgs((m) => [
          ...m,
          { role: "in", body: "(Bericht ontvangen in de inbox. Activeer de AI-agent met een API-key voor automatisch antwoord.)", system: true },
        ]);
      }
    } catch {
      setMsgs((m) => [...m, { role: "in", body: "(Fout bij verzenden)", system: true }]);
    }
    setTyping(false);
  }

  function newChat() {
    setMsgs([]);
    setConvId(null);
    setSession((s) => s + 1);
  }

  return (
    <>
      <div className="topbar">
        <h1>WhatsApp Business — demo</h1>
        {convId && (
          <Link className="btn ghost sm" href={`/inbox?c=${convId}`}>
            Bekijk in unified inbox →
          </Link>
        )}
      </div>
      <div className="content">
        <div className="banner" style={{ background: "#e7f7ee", borderColor: "#a7e0c0", color: "#0f6b3e" }}>
          Dit simuleert de <b>WhatsApp Business Platform</b> (Meta). Berichten gaan via de echte webhook
          <code> /api/whatsapp/webhook</code> de unified inbox in en krijgen 24/7 een AI-antwoord. Voor een
          <b> live</b> koppeling met klanten is alleen een BSP (360dialog / Twilio) + verify-token nodig — de
          webhook (Meta-verificatie + ontvangst) is al geïmplementeerd.
        </div>

        <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
          {/* Telefoon */}
          <div className="phone">
            <div className="wa-top">
              <div className="wa-ava">O</div>
              <div style={{ flex: 1 }}>
                <b>Orange Travel</b>
                <div className="wa-status">{typing ? "aan het typen…" : "online · reageert direct"}</div>
              </div>
              <span style={{ opacity: 0.8 }}>📞 ⋮</span>
            </div>
            <div className="wa-body" ref={bodyRef}>
              <div className="wa-day">Vandaag</div>
              {msgs.length === 0 && (
                <div className="wa-hint">Stuur een bericht als klant — net als op WhatsApp 👇</div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={`wa-msg ${m.role}`} style={m.system ? { fontStyle: "italic", opacity: 0.85 } : null}>
                  {m.body}
                  {!m.system && <span className="wa-time">{m.role === "out" ? "✓✓" : "🤖"}</span>}
                </div>
              ))}
              {typing && <div className="wa-msg in wa-typing">● ● ●</div>}
            </div>
            <div className="wa-input">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Typ een bericht…"
              />
              <button className="wa-send" onClick={() => send()}>➤</button>
            </div>
          </div>

          {/* Uitleg + suggesties */}
          <div style={{ flex: 1, minWidth: 280 }}>
            <div className="card mb">
              <h3>Probeer een vraag</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {SUGGESTIES.map((s) => (
                  <button key={s} className="btn ghost sm" style={{ justifyContent: "flex-start" }} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <button className="btn sm mt" onClick={newChat}>↻ Nieuw gesprek</button>
            </div>

            <div className="card">
              <h3>Hoe het werkt</h3>
              <ol className="muted" style={{ fontSize: 13, paddingLeft: 18, lineHeight: 1.9 }}>
                <li>Klant stuurt een WhatsApp-bericht → Meta → <code>/api/whatsapp/webhook</code></li>
                <li>De middleware maakt/vindt een gesprek in de <b>unified inbox</b></li>
                <li>De <b>RAG AI-agent</b> antwoordt direct, gegrond in tour-/prijsdata</li>
                <li>Buiten kantoortijd (EU 's nachts, GMT-3) krijgt de klant tóch meteen antwoord</li>
              </ol>
              <div className="pill green" style={{ marginTop: 6 }}>
                <span className="dot" /> AI-agent {aiActive ? "live" : "niet geactiveerd"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
