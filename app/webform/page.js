"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Interne beheerpagina: uitleg + live preview van het publieke website-formulier
// (/f) + kopieerbare embed-snippet om op de eigen website te plakken.
export default function WebformAdmin() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const formUrl = `${origin}/f`;
  const snippet = `<iframe
  src="${formUrl}"
  title="Orange Travel — reisaanvraag"
  style="width:100%;max-width:600px;height:760px;border:0;border-radius:12px;overflow:hidden"
  loading="lazy">
</iframe>`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard niet beschikbaar */
    }
  }

  return (
    <>
      <div className="topbar">
        <h1>Webformulier</h1>
        {origin && (
          <a className="btn ghost sm" href={formUrl} target="_blank" rel="noreferrer">
            Open formulier ↗
          </a>
        )}
      </div>
      <div className="content">
        <div className="banner" style={{ background: "#fff8f1", borderColor: "#ffd9b0", color: "#8a4b12" }}>
          Zet dit <b>reisaanvraag-formulier</b> op je eigen website. Elke aanvraag landt als
          <code> webform</code>-gesprek in de <Link href="/inbox">unified inbox</Link> en krijgt — net als
          WhatsApp — direct een AI-antwoord. Geen extern account nodig.
        </div>

        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-start" }}>
          {/* Embed-snippet */}
          <div style={{ flex: "1 1 340px", minWidth: 320 }}>
            <div className="card mb">
              <h3>1 · Plak deze embed-snippet op je website</h3>
              <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                Kopieer de code en plak hem in je website (of pagebuilder) waar het formulier moet komen.
              </p>
              <pre style={pre}>{snippet}</pre>
              <button className="btn sm mt" onClick={copy} disabled={!origin}>
                {copied ? "✓ Gekopieerd" : "Kopieer snippet"}
              </button>
            </div>

            <div className="card">
              <h3>Hoe het werkt</h3>
              <ol className="muted" style={{ fontSize: 13, paddingLeft: 18, lineHeight: 1.9 }}>
                <li>Bezoeker vult het formulier op je website in</li>
                <li>De aanvraag komt via <code>/api/public/intake</code> binnen</li>
                <li>Er ontstaat een <b>webform</b>-gesprek in de unified inbox</li>
                <li>De <b>RAG AI-agent</b> antwoordt direct, gegrond in tour-/prijsdata</li>
                <li>Je team pakt het op en maakt met één klik een deal aan</li>
              </ol>
            </div>
          </div>

          {/* Live preview */}
          <div style={{ flex: "1 1 340px", minWidth: 320 }}>
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--line)", fontSize: 12 }} className="muted">
                Live preview — zo ziet je bezoeker het
              </div>
              {origin && (
                <iframe
                  src={formUrl}
                  title="Preview reisaanvraag"
                  style={{ width: "100%", height: 760, border: 0, display: "block" }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const pre = {
  background: "#0f172a",
  color: "#e2e8f0",
  padding: 14,
  borderRadius: 10,
  fontSize: 12,
  lineHeight: 1.5,
  overflowX: "auto",
  whiteSpace: "pre",
  margin: 0,
};
