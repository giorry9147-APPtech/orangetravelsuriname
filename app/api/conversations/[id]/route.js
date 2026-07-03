import { q, one, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  await ready();
  const conv = await one(
    `SELECT id, channel, customer_name, customer_contact, subject, status,
       to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS created_at,
       to_char(last_message_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS last_message_at
     FROM conversations WHERE id = $1`,
    [params.id]
  );
  if (!conv) return Response.json({ error: "not found" }, { status: 404 });
  const messages = await q(
    `SELECT id, conversation_id, role, body,
       to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS created_at
     FROM messages WHERE conversation_id = $1 ORDER BY id ASC`,
    [params.id]
  );
  const deal = await one("SELECT * FROM deals WHERE conversation_id = $1 ORDER BY id ASC LIMIT 1", [params.id]);
  return Response.json({ ...conv, messages, deal: deal || null });
}

export async function PATCH(req, { params }) {
  await ready();
  const b = await req.json();
  const allowed = ["label", "status", "customer_name", "customer_contact", "subject"];
  const sets = [];
  const vals = [];
  let n = 1;
  for (const k of allowed) {
    if (k in b) {
      sets.push(`${k} = $${n++}`);
      vals.push(b[k]);
    }
  }
  if (sets.length === 0) return Response.json({ ok: true });
  vals.push(params.id);
  await q(`UPDATE conversations SET ${sets.join(", ")} WHERE id = $${n}`, vals);
  return Response.json({ ok: true });
}
