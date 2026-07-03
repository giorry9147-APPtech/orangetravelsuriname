"use client";
import { useEffect, useState } from "react";
import DocumentDoc from "@/app/components/DocumentDoc";

// Publieke documentweergave voor de klant (geen login nodig).
export default function PublicDocument({ params }) {
  const [doc, setDoc] = useState(undefined);

  useEffect(() => {
    fetch(`/api/public/document/${params.token}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setDoc);
  }, [params.token]);

  if (doc === undefined) return <div style={{ padding: 40 }}>Laden…</div>;
  if (doc === null)
    return <div style={{ padding: 40 }}>Dit document is niet (meer) beschikbaar.</div>;

  return (
    <div className="content" style={{ background: "var(--bg)", minHeight: "100vh", maxWidth: "none" }}>
      <div className="row no-print mb" style={{ justifyContent: "flex-end" }}>
        <button className="btn sm" onClick={() => window.print()}>Print / PDF opslaan</button>
      </div>
      <DocumentDoc p={doc.payload} />
    </div>
  );
}
