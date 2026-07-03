import { q, one, ready } from "@/lib/db";
import { generateAiReply, hasApiKey } from "@/lib/anthropic";
import { sendWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || "orange-travel-demo";

// Best-effort rate limiting (per instance) tegen misbruik van de publieke,
// AI-triggerende webhook. Max 20 berichten per minuut per IP.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 20;
}

// Meta webhook-verificatie
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return new Response(challenge || "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// Inkomend WhatsApp-bericht (Meta-formaat of simpel demo-formaat)
export async function POST(req) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  if (rateLimited(ip)) {
    return Response.json({ error: "te veel verzoeken" }, { status: 429 });
  }
  await ready();
  const body = await req.json().catch(() => ({}));

  let from, name, text, conversationId;
  if (body.entry) {
    try {
      const value = body.entry[0].changes[0].value;
      const m = value.messages[0];
      from = m.from;
      name = value.contacts?.[0]?.profile?.name || from;
      text = m.text?.body || "(media-bericht)";
    } catch {
      return Response.json({ error: "ongeldig Meta-payload" }, { status: 400 });
    }
  } else {
    from = body.from;
    name = body.name || from;
    text = body.text;
    conversationId = body.conversationId;
  }

  if (!text) return Response.json({ error: "text required" }, { status: 400 });

  let conv;
  if (conversationId) {
    conv = await one("SELECT * FROM conversations WHERE id = $1", [conversationId]);
  }
  if (!conv && from) {
    conv = await one(
      "SELECT * FROM conversations WHERE channel='whatsapp' AND customer_contact = $1 ORDER BY id DESC LIMIT 1",
      [from]
    );
  }
  if (!conv) {
    const rows = await q(
      "INSERT INTO conversations (channel, customer_name, customer_contact, subject) VALUES ('whatsapp',$1,$2,$3) RETURNING id",
      [name || "WhatsApp-klant", from || "", text.slice(0, 60)]
    );
    conv = { id: rows[0].id };
  }

  await q("INSERT INTO messages (conversation_id, role, body) VALUES ($1,'customer',$2)", [conv.id, text]);
  await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [conv.id]);

  let reply = null;
  if (hasApiKey()) {
    try {
      const history = await q("SELECT role, body FROM messages WHERE conversation_id = $1 ORDER BY id ASC", [conv.id]);
      reply = await generateAiReply(history);
      await q("INSERT INTO messages (conversation_id, role, body) VALUES ($1,'ai',$2)", [conv.id, reply]);
      await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [conv.id]);
      // Stuur het AI-antwoord ook echt terug over WhatsApp (indien live gekoppeld)
      if (from) await sendWhatsApp(from, reply);
    } catch {
      reply = null;
    }
  }

  return Response.json({ ok: true, conversationId: conv.id, reply, aiActive: hasApiKey() });
}
