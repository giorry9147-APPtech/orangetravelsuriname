import { q, one, ready } from "@/lib/db";
import { hasApiKey } from "@/lib/anthropic";
import Link from "next/link";
import DashTopActions from "./components/DashTopActions";
import Icon, { CHANNEL_ICON } from "./components/Icon";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHAN = {
  whatsapp: { cls: "whatsapp", icon: "whatsapp" },
  email: { cls: "email", icon: "mail" },
  instagram: { cls: "instagram", icon: "instagram" },
  webform: { cls: "webform", icon: "globe" },
  phone: { cls: "phone", icon: "phone" },
  agent: { cls: "phone", icon: "phone" },
};
const FUNNEL_COLOR = { blue: "#2563eb", amber: "#d9a017", orange: "#ea580c", green: "#1f9d57" };

function ago(s) {
  if (!s) return "";
  const t = new Date(s.replace(" ", "T") + "Z").getTime();
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "nu";
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} uur`;
  return `${Math.round(h / 24)} dagen`;
}

function badgeFor(c) {
  const map = {
    offerte: ["offerte", "Offerte"],
    factuur: ["offerte", "Factuur"],
    voucher: ["voucher", "Voucher"],
    reservering: ["voucher", "Reservering"],
  };
  if (c.deal_status && map[c.deal_status]) {
    const [cls, label] = map[c.deal_status];
    return { cls, label };
  }
  if (c.has_ai) return { cls: "ai", label: "AI beantwoord" };
  return { cls: "nieuw", label: "Nieuw" };
}

const LODGE_STATUS = {
  confirmed: { dot: "#1f9d57", cls: "ok", label: () => "bevestigd" },
  pending: { dot: "#e3a93a", cls: "wait", label: () => "wacht op reactie" },
  unavailable: { dot: "#d23b3b", cls: "full", label: (n) => (n ? `vol — ${n}` : "vol") },
  unknown: { dot: "#e3a93a", cls: "wait", label: () => "onbekend" },
};

export default async function Dashboard() {
  const live = hasApiKey();
  await ready();

  // KPI's
  const totalConvs = (await one("SELECT COUNT(*)::int AS c FROM conversations")).c;
  const todayConvs = (await one("SELECT COUNT(*)::int AS c FROM conversations WHERE created_at >= date_trunc('day', now())")).c;
  const aiConvs = (await one("SELECT COUNT(DISTINCT conversation_id)::int AS c FROM messages WHERE role='ai'")).c;
  const aiPct = totalConvs ? Math.round((aiConvs / totalConvs) * 100) : 0;
  const reaction = (
    await one(
      `SELECT AVG(EXTRACT(EPOCH FROM (r.t - cu.t))/60)::float8 AS avg_min
       FROM (SELECT conversation_id, MIN(created_at) t FROM messages WHERE role='customer' GROUP BY conversation_id) cu
       JOIN (SELECT conversation_id, MIN(created_at) t FROM messages WHERE role IN ('agent','ai') GROUP BY conversation_id) r
         ON r.conversation_id = cu.conversation_id
       WHERE r.t >= cu.t`
    )
  ).avg_min;
  const openDeals = (await one("SELECT COUNT(*)::int AS c FROM deals WHERE status <> 'reservering'")).c;
  const pendingLodges = (await one("SELECT COUNT(*)::int AS c FROM suppliers WHERE availability_status IN ('pending','unknown')")).c;

  let rVal = "—", rUnit = "";
  if (reaction != null) {
    if (reaction < 60) { rVal = Math.round(reaction); rUnit = "min"; }
    else { rVal = (reaction / 60).toFixed(1); rUnit = "uur"; }
  }

  // Binnenkomende aanvragen (top 5)
  const incoming = await q(
    `SELECT c.id, c.channel, c.customer_name, c.subject,
       to_char(c.last_message_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS last_message_at,
       (SELECT status FROM deals d WHERE d.conversation_id=c.id LIMIT 1) AS deal_status,
       EXISTS(SELECT 1 FROM messages m WHERE m.conversation_id=c.id AND m.role='ai') AS has_ai
     FROM conversations c ORDER BY c.last_message_at DESC LIMIT 5`
  );

  // Boekingspijplijn (funnel)
  const sm = {};
  (await q("SELECT status, COUNT(*)::int AS c FROM deals GROUP BY status")).forEach((r) => (sm[r.status] = r.c));
  const sum = (arr) => arr.reduce((s, k) => s + (sm[k] || 0), 0);
  const totalDeals = sum(["aanvraag", "offerte", "factuur", "voucher", "reservering"]);
  const funnel = [
    { label: "Aanvraag", color: "blue", n: totalDeals },
    { label: "Offerte", color: "amber", n: sum(["offerte", "factuur", "voucher", "reservering"]) },
    { label: "Factuur", color: "orange", n: sum(["factuur", "voucher", "reservering"]) },
    { label: "Voucher · reservering", color: "green", n: sum(["voucher", "reservering"]) },
  ];
  const maxN = Math.max(1, ...funnel.map((f) => f.n));

  // Lodges
  const lodges = await q("SELECT name, availability_status, notes FROM suppliers ORDER BY id LIMIT 6");

  return (
    <div className="dash-bg">
      <div className="dash-head">
        <div className="dl">
          <div>
            <h1>Dashboard</h1>
            <div className="sub">Operatie · boekingen</div>
          </div>
        </div>
        <DashTopActions />
      </div>

      <div className="dash-content">
        {!live && (
          <div className="dash-banner">
            <b>AI-agent staat klaar.</b> Voeg <code>ANTHROPIC_API_KEY</code> toe in{" "}
            <code>.env.local</code> en herstart om de live agent te activeren.
          </div>
        )}

        {/* KPI's */}
        <div className="kpi-grid">
          <Link className="kpi" href="/inbox">
            <div className="klabel">Nieuwe aanvragen</div>
            <div className="kval">{totalConvs}</div>
            <div className="kdelta up"><Icon name="trend-up" size={14} /> {todayConvs} vandaag</div>
          </Link>
          <Link className="kpi" href="/inbox">
            <div className="klabel">Gem. reactietijd</div>
            <div className="kval">{rVal}<span> {rUnit}</span></div>
            <div className="kdelta down"><Icon name="trend-down" size={14} /> was 6 uur</div>
          </Link>
          <Link className="kpi" href="/inbox">
            <div className="klabel">AI afgehandeld</div>
            <div className="kval">{aiPct}<span> %</span></div>
            <div className="kdelta mute">automatisch beantwoord</div>
          </Link>
          <Link className="kpi" href="/deals">
            <div className="klabel">Open boekingen</div>
            <div className="kval">{openDeals}</div>
            <div className="kdelta warn"><Icon name="clock" size={14} /> {pendingLodges} wachten op lodge</div>
          </Link>
        </div>

        {/* Binnenkomende aanvragen */}
        <div className="panel">
          <div className="panel-head">
            <h2>Binnenkomende aanvragen</h2>
            <Link className="hint" href="/inbox">alle kanalen →</Link>
          </div>
          {incoming.map((c) => {
            const ch = CHAN[c.channel] || CHAN.webform;
            const b = badgeFor(c);
            return (
              <Link key={c.id} href={`/inbox?c=${c.id}`} className="lead">
                <div className={`chan-ic ${ch.cls}`}><Icon name={ch.icon} size={19} /></div>
                <div className="lbody">
                  <div className="lname">{c.customer_name}</div>
                  <div className="lsub">{c.subject}</div>
                </div>
                <div className="lright">
                  <span className={`badge2 ${b.cls}`}>{b.label}</span>
                  <span className="ltime">{ago(c.last_message_at)}</span>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Pijplijn + lodges */}
        <div className="dash-2col">
          <div className="panel">
            <div className="panel-head">
              <h2>Boekingspijplijn</h2>
            </div>
            <div style={{ marginTop: 14 }}>
              {funnel.map((f) => (
                <div className="pl" key={f.label}>
                  <div className="pl-top">
                    <span className="pl-l">
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: FUNNEL_COLOR[f.color], display: "inline-block" }} />
                      {f.label}
                    </span>
                    <b>{f.n}</b>
                  </div>
                  <div className={`pbar ${f.color}`}>
                    <i style={{ width: `${(f.n / maxN) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>Beschikbaarheid lodges</h2>
              <Link className="hint" href="/suppliers" title="Beheer beschikbaarheid">↻</Link>
            </div>
            <div style={{ marginTop: 8 }}>
              {lodges.map((l) => {
                const st = LODGE_STATUS[l.availability_status] || LODGE_STATUS.unknown;
                return (
                  <div className="lodge" key={l.name}>
                    <span className="ll">
                      <span className="ldot" style={{ background: st.dot }} />
                      {l.name}
                    </span>
                    <span className={`lstat ${st.cls}`}>{st.label(l.notes)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
