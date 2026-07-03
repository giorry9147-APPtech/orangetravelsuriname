"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

const CHANNEL_PILL = { whatsapp: "green", email: "blue", instagram: "red", webform: "orange", phone: "amber", agent: "amber" };
const LABELS = {
  binnenloper: { text: "🟠 Binnenloper", cls: "orange" },
  vip: { text: "⭐ VIP", cls: "blue" },
  groep: { text: "👥 Groep", cls: "amber" },
};

function InboxInner() {
  const params = useSearchParams();
  const [convs, setConvs] = useState([]);
  const [active, setActive] = useState(null);
  const [detail, setDetail] = useState(null);
  const [draft, setDraft] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showWalkin, setShowWalkin] = useState(false);
  const bodyRef = useRef(null);

  async function loadConvs() {
    const r = await fetch("/api/conversations", { cache: "no-store" });
    const data = await r.json();
    setConvs(data);
    return data;
  }

  async function loadDetail(id) {
    const r = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
    setDetail(await r.json());
  }

  useEffect(() => {
    loadConvs().then((data) => {
      const fromUrl = params.get("c");
      const initial = fromUrl ? Number(fromUrl) : data[0]?.id;
      if (initial) setActive(initial);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (active) loadDetail(active);
  }, [active]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [detail]);

  async function send(role) {
    if (!draft.trim() || !active) return;
    setSending(true);
    await fetch(`/api/conversations/${active}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, body: draft }),
    });
    setDraft("");
    await loadDetail(active);
    await loadConvs();
    setSending(false);
  }

  async function createDeal() {
    if (!detail) return;
    setCreating(true);
    // AI kwalificeert eerst: bestemming/data/pax/budget uit het gesprek halen.
    let lead = {};
    try {
      const q = await fetch("/api/ai/qualify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: detail.id }),
      });
      if (q.ok) lead = await q.json();
    } catch {
      /* val terug op basisgegevens */
    }
    const r = await fetch("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversation_id: detail.id,
        customer_name: detail.customer_name,
        destination: lead.destination || detail.subject || "",
        travel_dates: lead.travel_dates || "",
        pax: lead.pax && lead.pax > 0 ? lead.pax : 1,
        budget: lead.budget || "",
        status: "aanvraag",
        notes: lead.summary
          ? `AI-kwalificatie: ${lead.summary}`
          : `Automatisch aangemaakt uit ${detail.channel}-aanvraag`,
      }),
    });
    const data = await r.json();
    setCreating(false);
    if (data.id) window.location.href = `/deals/${data.id}`;
  }

  async function runAi() {
    if (!active) return;
    setAiLoading(true);
    const r = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: active }),
    });
    const data = await r.json();
    if (!r.ok) alert(data.error || "AI-fout");
    await loadDetail(active);
    await loadConvs();
    setAiLoading(false);
  }

  async function setLabel(labelKey) {
    if (!active) return;
    await fetch(`/api/conversations/${active}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: labelKey || null }),
    });
    await loadDetail(active);
    await loadConvs();
  }

  return (
    <>
      <div className="topbar">
        <h1>Unified Inbox</h1>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn ghost sm" onClick={() => setShowWalkin(true)} title="Walk-in / binnenloper snel verwerken">
            🟠 Binnenloper
          </button>
          <button className="btn sm" onClick={() => setShowNew(true)}>
            + Nieuwe aanvraag
          </button>
        </div>
      </div>
      <div className="inbox">
        <div className="conv-list">
          {convs.map((c) => (
            <div
              key={c.id}
              className={`conv-item ${active === c.id ? "active" : ""}`}
              onClick={() => setActive(c.id)}
            >
              <div className="between">
                <span className="cn">{c.customer_name}</span>
                <span className={`pill ${CHANNEL_PILL[c.channel] || ""}`} style={{ fontSize: 10 }}>
                  {c.channel}
                </span>
              </div>
              {c.label && LABELS[c.label] && (
                <span className={`pill ${LABELS[c.label].cls}`} style={{ fontSize: 10, marginTop: 4 }}>
                  {LABELS[c.label].text}
                </span>
              )}
              <div className="cp">{c.last_message}</div>
            </div>
          ))}
        </div>

        <div className="thread">
          {!detail ? (
            <div style={{ padding: 40 }} className="muted">
              Selecteer een gesprek.
            </div>
          ) : (
            <>
              <div className="thread-head">
                <div>
                  <b>{detail.customer_name}</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {detail.customer_contact} · <span className="chan">{detail.channel}</span>
                    {detail.subject ? ` · ${detail.subject}` : ""}
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <select
                    value={detail.label || ""}
                    onChange={(e) => setLabel(e.target.value)}
                    style={{ width: 150 }}
                    title="Label toewijzen"
                  >
                    <option value="">— label —</option>
                    <option value="binnenloper">🟠 Binnenloper</option>
                    <option value="vip">⭐ VIP</option>
                    <option value="groep">👥 Groep</option>
                  </select>
                  {detail.deal ? (
                    <Link className="pill orange" href={`/deals/${detail.deal.id}`}>
                      Deal #{detail.deal.id} · {detail.deal.status} →
                    </Link>
                  ) : (
                    <button className="btn sm" onClick={createDeal} disabled={creating} title="AI kwalificeert het gesprek en maakt automatisch een gestructureerde deal">
                      {creating ? <><span className="spinner" /> AI maakt deal…</> : "🤖 Maak deal (AI-kwalificatie)"}
                    </button>
                  )}
                </div>
              </div>

              <div className="thread-body" ref={bodyRef}>
                {detail.messages.map((m) => (
                  <div key={m.id} className={`msg ${m.role}`}>
                    {m.body}
                    <div className="meta">
                      {m.role === "ai" ? "🤖 AI-agent" : m.role === "agent" ? "Medewerker" : "Klant"} ·{" "}
                      {m.created_at}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="msg ai">
                    <span className="spinner" /> AI denkt na…
                  </div>
                )}
              </div>

              <div className="thread-input">
                <textarea
                  placeholder="Typ een antwoord als medewerker…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send("agent");
                  }}
                />
                <button className="btn ghost sm" onClick={() => send("customer")} disabled={sending}>
                  + klantbericht
                </button>
                <button className="btn sm" onClick={() => send("agent")} disabled={sending}>
                  Verstuur
                </button>
                <button className="btn sm" onClick={runAi} disabled={aiLoading} title="Laat de AI-agent antwoorden">
                  {aiLoading ? <span className="spinner" /> : "🤖"} AI-antwoord
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {showNew && <NewConversation onClose={() => setShowNew(false)} onCreated={async (id) => {
        setShowNew(false);
        await loadConvs();
        setActive(id);
      }} />}

      {showWalkin && <WalkinModal onClose={() => setShowWalkin(false)} />}
    </>
  );
}

// Binnenloper (walk-in): WhatsApp-nummer + naam + wens → gelabeld gesprek + deal in één keer.
function WalkinModal({ onClose }) {
  const [f, setF] = useState({ customer_name: "", whatsapp: "", wens: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit() {
    setBusy(true);
    const cr = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: "whatsapp",
        customer_name: f.customer_name,
        customer_contact: f.whatsapp,
        subject: f.wens,
        body: f.wens || "Binnenloper aan de balie",
        label: "binnenloper",
      }),
    });
    const conv = await cr.json();
    const dr = await fetch("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversation_id: conv.id,
        customer_name: f.customer_name,
        destination: f.wens,
        status: "aanvraag",
        label: "binnenloper",
        notes: "Binnenloper (walk-in) — direct aan de balie verwerken",
      }),
    });
    const deal = await dr.json();
    window.location.href = `/deals/${deal.id}`;
  }
  return (
    <div style={overlay} onClick={onClose}>
      <div className="card" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
        <h3>🟠 Binnenloper aan de balie</h3>
        <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
          Vraag het WhatsApp-nummer, label als binnenloper en verwerk meteen ter plekke.
        </p>
        <div className="field"><label>Naam klant</label><input value={f.customer_name} onChange={set("customer_name")} placeholder="bv. Marlon" /></div>
        <div className="field"><label>WhatsApp-nummer</label><input value={f.whatsapp} onChange={set("whatsapp")} placeholder="+597 …" /></div>
        <div className="field"><label>Wens / gevraagde tour</label><input value={f.wens} onChange={set("wens")} placeholder="bv. Brownsberg 2 dagen, 2 pers" /></div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn ghost sm" onClick={onClose}>Annuleer</button>
          <button className="btn sm" onClick={submit} disabled={busy || !f.customer_name}>
            {busy ? <><span className="spinner" /> Aanmaken…</> : "Aanmaken → naar deal"}
          </button>
        </div>
      </div>
    </div>
  );
}

function NewConversation({ onClose, onCreated }) {
  const [f, setF] = useState({ channel: "whatsapp", customer_name: "", customer_contact: "", subject: "", body: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit() {
    const r = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    const data = await r.json();
    onCreated(data.id);
  }
  return (
    <div style={overlay} onClick={onClose}>
      <div className="card" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
        <h3>Nieuwe aanvraag binnen</h3>
        <div className="field">
          <label>Kanaal</label>
          <select value={f.channel} onChange={set("channel")}>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">E-mail</option>
            <option value="instagram">Instagram</option>
            <option value="webform">Webformulier</option>
            <option value="phone">Telefoon</option>
            <option value="agent">Reisagent</option>
          </select>
        </div>
        <div className="field">
          <label>Naam klant</label>
          <input value={f.customer_name} onChange={set("customer_name")} placeholder="bv. Jan Jansen" />
        </div>
        <div className="field">
          <label>Contact (telefoon / e-mail)</label>
          <input value={f.customer_contact} onChange={set("customer_contact")} />
        </div>
        <div className="field">
          <label>Onderwerp</label>
          <input value={f.subject} onChange={set("subject")} />
        </div>
        <div className="field">
          <label>Bericht van de klant</label>
          <textarea value={f.body} onChange={set("body")} style={{ height: 80 }} placeholder="Wat vraagt de klant?" />
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn ghost sm" onClick={onClose}>Annuleer</button>
          <button className="btn sm" onClick={submit} disabled={!f.customer_name || !f.body}>Aanmaken</button>
        </div>
      </div>
    </div>
  );
}

const overlay = {
  position: "fixed", inset: 0, background: "rgba(0,0,0,.35)",
  display: "grid", placeItems: "center", zIndex: 50,
};

export default function InboxPage() {
  return (
    <Suspense fallback={<div className="content">Laden…</div>}>
      <InboxInner />
    </Suspense>
  );
}
