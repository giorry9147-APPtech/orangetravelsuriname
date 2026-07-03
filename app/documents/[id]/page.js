"use client";
import { useEffect, useState } from "react";
import DocumentDoc from "@/app/components/DocumentDoc";

export default function DocumentView({ params }) {
  const [doc, setDoc] = useState(null);

  useEffect(() => {
    fetch(`/api/documents/${params.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setDoc);
  }, [params.id]);

  if (!doc) return <div className="content">Laden…</div>;

  return (
    <div className="content" style={{ background: "var(--bg)", minHeight: "100vh" }}>
      <div className="row no-print mb" style={{ justifyContent: "space-between" }}>
        <a className="btn ghost sm" href="#" onClick={(e) => { e.preventDefault(); history.back(); }}>← Terug</a>
        <button className="btn sm" onClick={() => window.print()}>Print / PDF</button>
      </div>
      <DocumentDoc p={doc.payload} />
    </div>
  );
}
