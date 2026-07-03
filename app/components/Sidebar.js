"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard", ico: "▦" },
  { href: "/inbox", label: "Unified Inbox", ico: "💬" },
  { href: "/whatsapp", label: "WhatsApp demo", ico: "🟢" },
  { href: "/deals", label: "Deals & Documenten", ico: "📋" },
  { href: "/register", label: "ONLINE-register", ico: "📇" },
  { href: "/suppliers", label: "Beschikbaarheid", ico: "🏕" },
];

export default function Sidebar() {
  const path = usePathname();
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
            <span className="ico">{l.ico}</span>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-foot">
        <b style={{ color: "#8a8175" }}>Hybride architectuur</b>
        <br />
        AI-agent · middleware · CRM-kern
      </div>
    </aside>
  );
}
