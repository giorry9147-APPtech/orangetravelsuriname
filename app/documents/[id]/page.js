"use client";
import { useEffect, useState } from "react";
import { COMPANY } from "@/lib/knowledge";

const TITLE = {
  offerte: "OFFERTE",
  factuur: "FACTUUR",
  voucher: "VOUCHER",
  reisvoorwaarden: "ALGEMENE REISVOORWAARDEN",
  meeneemlijst: "MEENEEMLIJST",
};

export default function DocumentView({ params }) {
  const [doc, setDoc] = useState(null);

  useEffect(() => {
    fetch(`/api/documents/${params.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setDoc);
  }, [params.id]);

  if (!doc) return <div className="content">Laden…</div>;
  const p = doc.payload;
  const isVoucher = p.type === "voucher";
  const isPriced = ["offerte", "factuur", "voucher"].includes(p.type);
  const vat = p.type === "factuur" ? p.subtotal * 0.1 : 0; // demo: 10% toeslag/BTW-illustratie
  const total = p.subtotal + vat;

  return (
    <div className="content" style={{ background: "var(--bg)", minHeight: "100vh" }}>
      <div className="row no-print mb" style={{ justifyContent: "space-between" }}>
        <a className="btn ghost sm" href="#" onClick={(e) => { e.preventDefault(); window.close(); history.back(); }}>← Terug</a>
        <button className="btn sm" onClick={() => window.print()}>🖨 Print / PDF</button>
      </div>

      <div className="doc">
        <div className="between" style={{ alignItems: "flex-start", marginBottom: 30 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "linear-gradient(135deg,#ff6a00,#e25500)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 22 }}>O</div>
              <div>
                <b style={{ fontSize: 18 }}>{COMPANY.name}</b>
                <div className="muted" style={{ fontSize: 12 }}>{COMPANY.location} · {COMPANY.email}</div>
              </div>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <h1>{TITLE[p.type]}</h1>
            <div className="docnum">{p.number}</div>
            <div className="muted" style={{ fontSize: 12 }}>{new Date(p.created_at).toLocaleDateString("nl-NL")}</div>
          </div>
        </div>

        <div className="grid cols-2" style={{ marginBottom: 26 }}>
          <div>
            <div className="muted" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em" }}>Voor</div>
            <b style={{ fontSize: 15 }}>{p.deal.customer_name}</b>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="muted" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em" }}>Reis</div>
            <b>{p.deal.destination || "Suriname"}</b>
            <div className="muted" style={{ fontSize: 13 }}>{p.deal.travel_dates} · {p.deal.pax} pax</div>
          </div>
        </div>

        {isPriced && (
          <>
            <table>
              <thead>
                <tr>
                  <th>Onderdeel</th>
                  {isVoucher ? <th>Supplier</th> : <th>Aantal</th>}
                  {!isVoucher && <th>Prijs p.s.</th>}
                  {!isVoucher && <th style={{ textAlign: "right" }}>Totaal</th>}
                  {isVoucher && <th style={{ textAlign: "right" }}>Aantal pax</th>}
                </tr>
              </thead>
              <tbody>
                {p.items.map((i, idx) => (
                  <tr key={idx}>
                    <td><b>{i.description}</b></td>
                    {isVoucher ? <td>{i.supplier || "—"}</td> : <td>{i.qty}</td>}
                    {!isVoucher && <td>${i.unit_price.toLocaleString()}</td>}
                    {!isVoucher && <td style={{ textAlign: "right" }}>${i.line_total.toLocaleString()}</td>}
                    {isVoucher && <td style={{ textAlign: "right" }}>{i.qty}</td>}
                  </tr>
                ))}
              </tbody>
            </table>

            {!isVoucher && (
              <div style={{ marginTop: 18, marginLeft: "auto", width: 280 }}>
                <div className="between" style={{ padding: "6px 0" }}>
                  <span className="muted">Subtotaal</span>
                  <span>${p.subtotal.toLocaleString()}</span>
                </div>
                {p.type === "factuur" && (
                  <div className="between" style={{ padding: "6px 0" }}>
                    <span className="muted">Toeslagen (10%)</span>
                    <span>${vat.toLocaleString()}</span>
                  </div>
                )}
                <div className="between" style={{ padding: "10px 0", borderTop: "2px solid var(--ink)", fontWeight: 800, fontSize: 18 }}>
                  <span>Totaal</span>
                  <span>${total.toLocaleString()}</span>
                </div>
              </div>
            )}
          </>
        )}

        {p.type === "reisvoorwaarden" && (
          <ol style={{ paddingLeft: 20, lineHeight: 1.9, fontSize: 14 }}>
            {p.terms.map((t, idx) => <li key={idx} style={{ marginBottom: 6 }}>{t}</li>)}
          </ol>
        )}

        {p.type === "meeneemlijst" && (
          <div>
            {p.tours?.length > 0 && (
              <p style={{ fontSize: 14 }}>
                <b>Jouw tour(s):</b> {p.tours.join(", ")}<br />
                <span className="muted" style={{ fontSize: 13 }}>Info & voorwaarden: <a href={p.tourLink}>{p.tourLink}</a></span>
              </p>
            )}
            <h3 style={{ marginTop: 18 }}>Meeneemlijst</h3>
            <ul style={{ listStyle: "none", paddingLeft: 0, columns: 2, fontSize: 14, lineHeight: 2 }}>
              {p.packing.map((t, idx) => <li key={idx}>☐ {t}</li>)}
            </ul>
            {p.tourTerms && <p className="muted" style={{ fontSize: 13, marginTop: 14 }}><b>Tourvoorwaarden:</b> {p.tourTerms}</p>}
          </div>
        )}

        <div style={{ marginTop: 36, paddingTop: 18, borderTop: "1px solid var(--line)" }} className="muted">
          {p.type === "offerte" && (
            <p style={{ fontSize: 12 }}>
              Deze offerte is 14 dagen geldig. Een aanbetaling van 25% bevestigt de boeking.
              Annuleringsvoorwaarden zijn van toepassing. Prijzen in USD.
            </p>
          )}
          {p.type === "factuur" && (
            <p style={{ fontSize: 12 }}>
              Betaling: Europese klanten via betaal-link (creditcard); lokaal via Mopé / bankoverschrijving / POS.
              Gelieve te betalen binnen 14 dagen onder vermelding van {p.number}.
            </p>
          )}
          {isVoucher && (
            <p style={{ fontSize: 12 }}>
              Toon deze voucher bij de supplier. Geldig voor de genoemde reis en pax. Vragen? {COMPANY.whatsapp}.
            </p>
          )}
          {p.type === "reisvoorwaarden" && (
            <p style={{ fontSize: 12 }}>
              Door ondertekening gaat de klant akkoord met bovenstaande algemene reisvoorwaarden.
              Handtekening: ______________________  Datum: __________
            </p>
          )}
          {p.type === "meeneemlijst" && (
            <p style={{ fontSize: 12 }}>
              Fijne reis! Neem deze lijst mee en check alles af voor vertrek. Vragen? {COMPANY.whatsapp}.
            </p>
          )}
          <p style={{ fontSize: 11, marginTop: 10 }}>
            {COMPANY.name} · {COMPANY.location} · {COMPANY.whatsapp} · {COMPANY.email}
          </p>
        </div>
      </div>
    </div>
  );
}
