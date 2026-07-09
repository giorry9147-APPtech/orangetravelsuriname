"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const LINKS = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/inbox", label: "Unified Inbox", icon: "inbox" },
  { href: "/whatsapp", label: "WhatsApp", icon: "whatsapp" },
  { href: "/webform", label: "Webformulier", icon: "globe" },
  { href: "/trips", label: "Trips & Catalogus", icon: "map" },
  { href: "/deals", label: "Deals & Documenten", icon: "deals" },
  { href: "/register", label: "ONLINE-register", icon: "register" },
  { href: "/suppliers", label: "Beschikbaarheid", icon: "availability" },
  { href: "/koppelingen", label: "Koppelingen", icon: "refresh" },
];

// Publieke routes tonen de app-sidebar niet (login, klant-documenten,
// ondertekenen, en het embedbare website-formulier).
const HIDE_ON = ["/login", "/f", "/d/", "/sign"];

export default function Sidebar() {
  const path = usePathname();
  if (HIDE_ON.some((p) => path === p || path.startsWith(p))) return null;
  const isActive = (href) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">O</div>
        <div>
          <b>Orange Travel</b>
          <small>Suriname · Booking Suite</small>
        </div>
      </div>
      <nav className="nav">
        <div className="nav-label">Operatie</div>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={isActive(l.href) ? "active" : ""}>
            <span className="ico"><Icon name={l.icon} size={17} /></span>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button
          className="btn ghost sm"
          style={{ width: "100%", justifyContent: "center", marginBottom: 8 }}
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            window.location.href = "/login";
          }}
        >
          Uitloggen
        </button>
        <b style={{ color: "#475467" }}>Hybride architectuur</b>
        <br />
        AI-agent · middleware · CRM-kern
      </div>
    </aside>
  );
}
