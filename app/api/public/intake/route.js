import { q, ready } from "@/lib/db";
import { generateAiReply, hasApiKey } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Publiek website-intake-endpoint. Een reisaanvraag vanaf de eigen website
// (of een ingesloten iframe) landt hier, wordt een 'webform'-gesprek in de
// unified inbox en krijgt — net als WhatsApp — direct een AI-antwoord.

// CORS: het formulier kan op een ander domein staan (klant-website).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return Response.json(data, { status, headers: CORS });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// Best-effort rate limiting (per instance) tegen misbruik van het publieke,
// AI-triggerende endpoint. Max 8 aanvragen per minuut per IP.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 8;
}

// Bouw één leesbaar klantbericht uit de formuliervelden.
function composeMessage({ message, destination, travel_dates, pax, budget }) {
  const details = [];
  if (destination) details.push(`bestemming/tour: ${destination}`);
  if (travel_dates) details.push(`reisdata: ${travel_dates}`);
  if (pax) details.push(`personen: ${pax}`);
  if (budget) details.push(`budget: ${budget}`);
  const base = (message || "").trim();
  if (!details.length) return base;
  const suffix = `(via websiteformulier — ${details.join(", ")})`;
  return base ? `${base}\n\n${suffix}` : suffix;
}

export async function POST(req) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  if (rateLimited(ip)) {
    return json({ error: "Te veel aanvragen. Probeer het zo weer." }, 429);
  }

  const body = await req.json().catch(() => ({}));
  const name = (body.name || "").trim();
  const contact = (body.contact || "").trim();
  const destination = (body.destination || "").trim();
  const travel_dates = (body.travel_dates || "").trim();
  const budget = (body.budget || "").trim();
  const pax = Number.parseInt(body.pax, 10) || 0;
  const message = (body.message || "").trim();

  // Honeypot: bots vullen dit verborgen veld. Doe alsof het slaagde.
  if ((body.company || "").trim()) {
    return json({ ok: true, aiActive: hasApiKey() });
  }

  if (!name || (!message && !destination)) {
    return json({ error: "Vul je naam en je reiswens in." }, 400);
  }

  await ready();

  const text = composeMessage({ message, destination, travel_dates, pax, budget });
  const subject = (destination || message || "Website-aanvraag").slice(0, 60);

  const rows = await q(
    "INSERT INTO conversations (channel, customer_name, customer_contact, subject) VALUES ('webform',$1,$2,$3) RETURNING id",
    [name, contact, subject]
  );
  const conversationId = rows[0].id;

  await q("INSERT INTO messages (conversation_id, role, body) VALUES ($1,'customer',$2)", [conversationId, text]);
  await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [conversationId]);

  let reply = null;
  if (hasApiKey()) {
    try {
      const history = await q("SELECT role, body FROM messages WHERE conversation_id = $1 ORDER BY id ASC", [conversationId]);
      reply = await generateAiReply(history);
      await q("INSERT INTO messages (conversation_id, role, body) VALUES ($1,'ai',$2)", [conversationId, reply]);
      await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [conversationId]);
    } catch {
      reply = null;
    }
  }

  return json({ ok: true, conversationId, reply, aiActive: hasApiKey() });
}
