"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const FLOW = ["aanvraag", "offerte", "factuur", "voucher", "reservering"];
const DOC_LABEL = {
  offerte: "Offerte",
  factuur: "Factuur",
  voucher: "Voucher",
  reisvoorwaarden: "Reisvoorwaarden",
  meeneemlijst: "Meeneemlijst",
};
const PAY_METHODS = ["Betaal-link (creditcard)", "Mopé", "Bankoverschrijving", "Contant", "POS"];
const AVAIL = {
  confirmed: { pill: "green", label: "bevestigd" },
  pending: { pill: "amber", label: "gevraagd" },
  unavailable: { pill: "red", label: "vol" },
  unknown: { pill: "red", label: "onbekend" },
};

export default function DealDetail({ params }) {
  const id = params.id;
  const router = useRouter();
  const [deal, setDeal] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [trips, setTrips] = useState([]);
  const [item, setItem] = useState({ description: "", qty: 1, unit_price: 0, supplier_id: "" });
  const [busy, setBusy] = useState(false);
  const [qing, setQing] = useState(false);
  const [payMethod, setPayMethod] = useState(PAY_METHODS[0]);

  async function load() {
    const [dr, sr, tr] = await Promise.all([
      fetch(`/api/deals/${id}`, { cache: "no-store" }),
      fetch(`/api/suppliers`, { cache: "no-store" }),
      fetch(`/api/trips`, { cache: "no-store" }),
    ]);
    setDeal(await dr.json());
    setSuppliers(await sr.json());
    setTrips((await tr.json()).filter((t) => t.active));
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function addItem() {
    if (!item.description) return;
    await fetch(`/api/deals/${id}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...item,
        qty: Number(item.qty),
        unit_price: Number(item.unit_price),
        supplier_id: item.supplier_id || null,
      }),
    });
    setItem({ description: "", qty: deal?.pax || 1, unit_price: 0, supplier_id: "" });
    load();
  }

  async function removeItem(itemId) {
    await fetch(`/api/deals/${id}/items?itemId=${itemId}`, { method: "DELETE" });
    load();
  }

  function quickAdd(tour) {
    setItem({ description: tour.name, qty: deal?.pax || tour.min_pax, unit_price: tour.price_per_person_usd, supplier_id: "" });
  }

  async function genDoc(type) {
    setBusy(true);
    const r = await fetch(`/api/deals/${id}/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    const data = await r.json();
    setBusy(false);
    await load();
    if (data.id) window.open(`/documents/${data.id}`, "_blank");
  }

  async function qualify() {
    if (!deal.conversation_id) return;
    setQing(true);
    const r = await fetch("/api/ai/qualify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: deal.conversation_id }),
    });
    const x = await r.json();
    if (!r.ok) {
      alert(x.error || "AI-fout");
      setQing(false);
      return;
    }
    await fetch(`/api/deals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        destination: x.destination || deal.destination,
        travel_dates: x.travel_dates || deal.travel_dates,
        pax: x.pax && x.pax > 0 ? x.pax : deal.pax,
        budget: x.budget || deal.budget,
        notes: deal.notes ? `${deal.notes}\nAI-kwalificatie: ${x.summary}` : `AI-kwalificatie: ${x.summary}`,
      }),
    });
    setQing(false);
    load();
  }

  async function checkAvail(it) {
    if (!it.supplier_id) return;
    await fetch(`/api/suppliers/${it.supplier_id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dates: deal.travel_dates, pax: deal.pax }),
    });
    // Log de check terug in de deal-notities
    const stamp = new Date().toLocaleString("nl-NL");
    const line = `Beschikbaarheidscheck ${it.supplier_name} (${it.description}) verstuurd — ${stamp}`;
    await fetch(`/api/deals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: deal.notes ? `${deal.notes}\n${line}` : line }),
    });
    load();
  }

  async function setStatus(status) {
    await fetch(`/api/deals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  async function markPaid() {
    await fetch(`/api/deals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payment_status: "betaald",
        payment_method: payMethod,
        payment_amount: deal.total,
      }),
    });
    load();
  }

  async function reopenPayment() {
    await fetch(`/api/deals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_status: "open" }),
    });
    load();
  }

  async function toggleTerms() {
    await fetch(`/api/deals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ terms_signed: !deal.terms_signed }),
    });
    load();
  }

  async function syncQb(docId) {
    const r = await fetch(`/api/documents/${docId}/quickbooks`, { method: "POST" });
    const d = await r.json();
    if (!r.ok) alert(d.error || "QuickBooks-sync mislukt");
    else if (d.live) alert(`Factuur ${d.number} is in QuickBooks aangemaakt (${d.ref}).`);
    load();
  }

  async function sendDoc(docId) {
    const r = await fetch(`/api/documents/${docId}/send`, { method: "POST" });
    const d = await r.json();
    await load();
    if (d.link && !d.delivered) {
      alert(`Deel-link (geen gekoppeld gesprek):\n${d.link}`);
    }
  }

  if (!deal) return <div className="content">Laden…</div>;
  const curStep = FLOW.indexOf(deal.status);

  return (
    <>
      <div className="topbar">
        <h1>Deal #{deal.id} · {deal.customer_name}</h1>
        <button className="btn ghost sm" onClick={() => router.push("/deals")}>← Alle deals</button>
      </div>
      <div className="content">
        <div className="card mb">
          <div className="flow">
            {FLOW.map((s, i) => (
              <span
                key={s}
                className={`step ${i < curStep ? "done" : i === curStep ? "cur" : ""}`}
                style={{ cursor: "pointer" }}
                onClick={() => setStatus(s)}
                title="Klik om status te zetten"
              >
                {i < curStep ? "✓ " : ""}{s}
              </span>
            ))}
          </div>
          <div className="row mt" style={{ gap: 24 }}>
            <div><div className="muted" style={{ fontSize: 11 }}>BESTEMMING</div><b>{deal.destination || "—"}</b></div>
            <div><div className="muted" style={{ fontSize: 11 }}>REISDATA</div><b>{deal.travel_dates || "—"}</b></div>
            <div><div className="muted" style={{ fontSize: 11 }}>PAX</div><b>{deal.pax}</b></div>
            <div><div className="muted" style={{ fontSize: 11 }}>BUDGET</div><b>{deal.budget || "—"}</b></div>
            <div>
              <div className="muted" style={{ fontSize: 11 }}>BETALING</div>
              <span className={`pill ${deal.payment_status === "betaald" ? "green" : "amber"}`}>
                {deal.payment_status === "betaald" ? `betaald · ${deal.payment_method || ""}` : "open"}
              </span>
            </div>
            <div>
              <div className="muted" style={{ fontSize: 11 }}>VOORWAARDEN</div>
              <span className={`pill ${deal.terms_signed ? "green" : ""}`}>
                {deal.terms_signed ? "✓ ondertekend" : "niet ondertekend"}
              </span>
            </div>
            {deal.conversation_id && (
              <>
                <button className="btn sm" onClick={qualify} disabled={qing} title="Laat de AI bestemming/data/pax/budget uit het gesprek halen en de deal invullen">
                  {qing ? <><span className="spinner" /> Kwalificeren…</> : "🤖 Kwalificeer met AI"}
                </button>
                <Link className="pill blue" href={`/inbox?c=${deal.conversation_id}`}>💬 Open gesprek</Link>
              </>
            )}
          </div>
          {deal.notes && (
            <div className="mt" style={{ fontSize: 12, color: "var(--muted)", whiteSpace: "pre-wrap", borderTop: "1px solid var(--line)", paddingTop: 10 }}>
              <b>Log:</b>{"\n"}{deal.notes}
            </div>
          )}
        </div>

        <div className="grid cols-2">
          {/* Itinerary / items */}
          <div className="card">
            <h3>Itinerary &amp; prijsopbouw</h3>
            <table>
              <thead>
                <tr><th>Onderdeel</th><th>Supplier</th><th>Aantal</th><th style={{ textAlign: "right" }}>Prijs</th><th></th></tr>
              </thead>
              <tbody>
                {deal.items.map((i) => {
                  const av = AVAIL[i.availability_status] || AVAIL.unknown;
                  return (
                    <tr key={i.id}>
                      <td>{i.description}</td>
                      <td>
                        {i.supplier_name ? (
                          <div className="row" style={{ gap: 6 }}>
                            <span className="muted">{i.supplier_name}</span>
                            <span className={`pill ${av.pill}`} style={{ fontSize: 10 }}>{av.label}</span>
                            <button className="btn ghost sm" style={{ padding: "2px 7px" }} onClick={() => checkAvail(i)} title="Stuur WhatsApp-beschikbaarheidscheck">📲</button>
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>{i.qty} × ${i.unit_price}</td>
                      <td style={{ textAlign: "right" }}>${(i.qty * i.unit_price).toLocaleString()}</td>
                      <td><span style={{ cursor: "pointer", color: "var(--red)" }} onClick={() => removeItem(i.id)}>✕</span></td>
                    </tr>
                  );
                })}
                {deal.items.length === 0 && (
                  <tr><td colSpan={5} className="muted">Nog geen onderdelen. Voeg tours toe ↓</td></tr>
                )}
              </tbody>
              {deal.items.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan={3} style={{ fontWeight: 700 }}>Totaal</td>
                    <td colSpan={2} style={{ textAlign: "right", fontWeight: 800, fontSize: 16 }}>
                      ${deal.total.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>

            <div className="mt">
              <label>Snel toevoegen uit tourcatalogus</label>
              <div className="row" style={{ gap: 6 }}>
                {trips.map((t) => (
                  <button key={t.id} className="btn ghost sm" onClick={() => quickAdd(t)} title={`$${t.price_per_person_usd} p.p.`}>
                    + {t.name.split(" — ")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="row mt" style={{ gap: 8, alignItems: "flex-end" }}>
              <div style={{ flex: 2 }}>
                <label>Omschrijving</label>
                <input value={item.description} onChange={(e) => setItem({ ...item, description: e.target.value })} />
              </div>
              <div style={{ width: 70 }}>
                <label>Aantal</label>
                <input type="number" value={item.qty} onChange={(e) => setItem({ ...item, qty: e.target.value })} />
              </div>
              <div style={{ width: 90 }}>
                <label>Prijs p.s.</label>
                <input type="number" value={item.unit_price} onChange={(e) => setItem({ ...item, unit_price: e.target.value })} />
              </div>
              <button className="btn sm" onClick={addItem}>Toevoegen</button>
            </div>
            <div className="field mt">
              <label>Supplier koppelen (optioneel)</label>
              <select value={item.supplier_id} onChange={(e) => setItem({ ...item, supplier_id: e.target.value })}>
                <option value="">— geen —</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          {/* Documents */}
          <div className="card">
            <h3>Documenten genereren</h3>
            <p className="muted" style={{ fontSize: 13 }}>
              Genereert automatisch een document uit de deal-data en zet de status mee in de flow.
            </p>
            <div className="row mb" style={{ gap: 6 }}>
              <button className="btn sm" onClick={() => genDoc("offerte")} disabled={busy || deal.items.length === 0}>
                📄 Offerte
              </button>
              <button className="btn sm" onClick={() => genDoc("factuur")} disabled={busy || deal.items.length === 0}>
                🧾 Factuur
              </button>
              <button className="btn sm" onClick={() => genDoc("voucher")} disabled={busy}>
                🎫 Voucher
              </button>
              <button className="btn sm ghost" onClick={() => genDoc("reisvoorwaarden")} disabled={busy}>
                📜 Reisvoorwaarden
              </button>
              <button className="btn sm ghost" onClick={() => genDoc("meeneemlijst")} disabled={busy}>
                🎒 Meeneemlijst
              </button>
            </div>
            {deal.items.length === 0 && <div className="banner">Voeg eerst onderdelen toe voor offerte/factuur.</div>}

            <h3 className="mt">Gegenereerde documenten</h3>
            {deal.documents.length === 0 ? (
              <p className="muted">Nog geen documenten.</p>
            ) : (
              <table>
                <tbody>
                  {deal.documents.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <span className="pill orange">{DOC_LABEL[d.type] || d.type}</span> <b>{d.number}</b>
                        {d.synced_quickbooks && <span className="pill green" style={{ marginLeft: 6, fontSize: 10 }}>QuickBooks ✓</span>}
                        {d.sent_at && <span className="pill blue" style={{ marginLeft: 6, fontSize: 10 }}>verzonden</span>}
                        <div className="muted" style={{ fontSize: 12 }}>{d.created_at}</div>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                          {d.type === "factuur" && !d.synced_quickbooks && (
                            <button className="btn ghost sm" onClick={() => syncQb(d.id)} title="Sync deze factuur naar QuickBooks">
                              QuickBooks
                            </button>
                          )}
                          <button className="btn sm" onClick={() => sendDoc(d.id)} title="Stuur dit document naar de klant (in het gesprek)">
                            {d.sent_at ? "Opnieuw sturen" : "Verstuur naar klant"}
                          </button>
                          <a className="btn ghost sm" href={`/documents/${d.id}`} target="_blank">Openen</a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Betaling & voorwaarden */}
        <div className="grid cols-2 mt">
          <div className="card">
            <h3>💳 Betaling</h3>
            <div className="between mb">
              <span>Status</span>
              <span className={`pill ${deal.payment_status === "betaald" ? "green" : "amber"}`}>
                {deal.payment_status === "betaald" ? "betaald" : "open"}
              </span>
            </div>
            <div className="between mb">
              <span className="muted">Bedrag</span>
              <b>${(deal.payment_amount || deal.total || 0).toLocaleString()}</b>
            </div>
            {deal.payment_status === "betaald" ? (
              <div className="row">
                <span className="pill green">Betaald via {deal.payment_method}</span>
                <button className="btn ghost sm" onClick={reopenPayment}>Heropen</button>
              </div>
            ) : (
              <div className="row" style={{ alignItems: "flex-end", gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <label>Betaalmethode</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                    {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <button className="btn sm" onClick={markPaid}>✓ Markeer als betaald</button>
              </div>
            )}
          </div>

          <div className="card">
            <h3>📜 Algemene reisvoorwaarden</h3>
            <p className="muted" style={{ fontSize: 13 }}>
              De klant ondertekent de reisvoorwaarden. Genereer het document via de knop hierboven en registreer de ondertekening.
            </p>
            <div className="row">
              <span className={`pill ${deal.terms_signed ? "green" : "amber"}`}>
                {deal.terms_signed ? "✓ Ondertekend door klant" : "Nog niet ondertekend"}
              </span>
              <button className="btn ghost sm" onClick={toggleTerms}>
                {deal.terms_signed ? "Markeer als niet-ondertekend" : "Markeer als ondertekend"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
