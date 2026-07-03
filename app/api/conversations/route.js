import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await ready();
  const rows = await q(
    `SELECT c.id, c.channel, c.customer_name, c.customer_contact, c.subject, c.status, c.label,
       to_char(c.created_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS created_at,
       to_char(c.last_message_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS last_message_at,
       (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
       (SELECT COUNT(*)::int FROM messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c
     ORDER BY c.last_message_at DESC`
  );
  return Response.json(rows);
}

export async function POST(req) {
  await ready();
  const { channel, customer_name, customer_contact, subject, body, label } = await req.json();
  const rows = await q(
    "INSERT INTO conversations (channel, customer_name, customer_contact, subject, label) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [channel || "whatsapp", customer_name || "Onbekend", customer_contact || "", subject || "", label || null]
  );
  const id = rows[0].id;
  if (body) {
    await q("INSERT INTO messages (conversation_id, role, body) VALUES ($1,'customer',$2)", [id, body]);
    await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [id]);
  }
  return Response.json({ id });
}
