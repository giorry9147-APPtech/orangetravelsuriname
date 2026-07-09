"use client";
import { useEffect, useState } from "react";

const QB_MSG = {
  connected: { cls: "green", text: "✅ QuickBooks is gekoppeld." },
  denied: { cls: "amber", text: "Koppeling geannuleerd in QuickBooks." },
  state_mismatch: { cls: "red", text: "Beveiligingscontrole mislukt (state). Probeer opnieuw." },
  unconfigured: { cls: "amber", text: "QuickBooks-credentials ontbreken nog (zie stappen hieronder)." },
  error: { cls: "red", text: "Er ging iets mis bij het koppelen. Probeer opnieuw." },
};

export default function KoppelingenPage() {
  const [qb, setQb] = useState(null);
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/quickbooks/status", { cache: "no-store" });
    setQb(await r.json());
  }

  useEffect(() => {
    load();
    const p = new URLSearchParams(window.location.search).get("qb");
    if (p && QB_MSG[p]) {
      setFlash(QB_MSG[p]);
      window.history.replaceState({}, "", "/koppelingen");
    }
  }, []);

  async function disconnect() {
    setBusy(true);
    await fetch("/api/quickbooks/disconnect", { method: "POST" });
    await load();
    setBusy(false);
  }

  return (
    <>
      <div className="topbar">
        <h1>Koppelingen</h1>
      </div>
      <div className="content">
        {flash && (
          <div className={`pill ${flash.cls}`} style={{ marginBottom: 16, display: "inline-block" }}>
            {flash.text}
          </div>
        )}

        <div className="card mb" style={{ maxWidth: 720 }}>
          <div className="between" style={{ alignItems: "flex-start" }}>
            <div>
              <h3 style={{ marginBottom: 4 }}>QuickBooks Online</h3>
              <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                Push facturen automatisch naar je boekhouding via de officiële Intuit-API (OAuth2).
              </p>
            </div>
            <QbBadge qb={qb} />
          </div>

          {!qb ? (
            <p className="muted">Status laden…</p>
          ) : !qb.configured ? (
            <div className="banner">
              De koppeling staat klaar in de code, maar mist nog credentials. Lever een Intuit-app aan
              (zie stappen hieronder) en zet de env-variabelen op Vercel — daarna verschijnt hier de
              <b> Koppel</b>-knop.
            </div>
          ) : qb.connected ? (
            <div>
              <div className="banner" style={{ background: "#e7f7ee", borderColor: "#a7e0c0", color: "#0f6b3e" }}>
                Verbonden met QuickBooks ({qb.env}) · bedrijf-ID <code>{qb.realmId}</code>. Facturen die je
                vanaf een deal synct, worden nu echt in QuickBooks aangemaakt.
              </div>
              <button className="btn ghost sm" onClick={disconnect} disabled={busy}>
                {busy ? "Verbreken…" : "Koppeling verbreken"}
              </button>
            </div>
          ) : (
            <div>
              <p className="muted" style={{ fontSize: 13 }}>
                Omgeving: <b>{qb.env}</b>. Klik om je QuickBooks-bedrijf te koppelen.
              </p>
              <a className="btn sm" href="/api/quickbooks/connect">
                Koppel QuickBooks →
              </a>
            </div>
          )}
        </div>

        <div className="card" style={{ maxWidth: 720 }}>
          <h3>Wat jij aanlevert (eenmalig)</h3>
          <ol className="muted" style={{ fontSize: 13, paddingLeft: 18, lineHeight: 1.9 }}>
            <li>Maak een app op <code>developer.intuit.com</code> (QuickBooks Online Accounting).</li>
            <li>Zet de <b>Redirect-URI</b> op <code>&lt;jouw-domein&gt;/api/quickbooks/callback</code>.</li>
            <li>Geef mij <code>client_id</code> en <code>client_secret</code> → ik zet ze als
              <code> QUICKBOOKS_CLIENT_ID</code> / <code>QUICKBOOKS_CLIENT_SECRET</code> op Vercel.</li>
            <li>Kies de omgeving via <code>QUICKBOOKS_ENV=sandbox</code> (test) of <code>production</code>.</li>
            <li>Kom terug op deze pagina en klik <b>Koppel QuickBooks</b> — je logt één keer in bij Intuit.</li>
          </ol>
          <p className="muted" style={{ fontSize: 12 }}>
            Tot dat moment blijft de sync-knop op facturen als demo werken (markeert als gesynchroniseerd,
            zonder echte push).
          </p>
        </div>
      </div>
    </>
  );
}

function QbBadge({ qb }) {
  if (!qb) return null;
  if (!qb.configured) return <span className="pill amber">Niet geconfigureerd</span>;
  if (qb.connected) return <span className="pill green"><span className="dot" /> Verbonden</span>;
  return <span className="pill amber">Geconfigureerd · niet verbonden</span>;
}
