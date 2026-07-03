"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DashTopActions() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const today = new Date().toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="dr">
      <button className="date-pill" onClick={() => router.refresh()} title="Ververs live data">
        📅 {today}
      </button>
      <div style={{ position: "relative" }}>
        <button className="avatar" onClick={() => setOpen((o) => !o)} title="Profiel">XR</button>
        {open && (
          <>
            <div style={{ position: "fixed", inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
            <div className="avatar-menu">
              <div className="am-head">
                <div className="avatar" style={{ width: 36, height: 36, fontSize: 13 }}>XR</div>
                <div>
                  <b>Xiara</b>
                  <div className="muted" style={{ fontSize: 12 }}>Operatie · Orange Travel</div>
                </div>
              </div>
              <div className="am-sep" />
              <button className="am-item" onClick={() => { router.refresh(); setOpen(false); }}>
                ↻ Ververs live data
              </button>
              <a className="am-item" href="/inbox">💬 Naar inbox</a>
              <a className="am-item" href="/deals">📋 Naar deals</a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
