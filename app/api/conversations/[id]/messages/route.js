import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req, { params }) {
  await ready();
  const { role, body } = await req.json();
  if (!body) return Response.json({ error: "body required" }, { status: 400 });
  const rows = await q(
    "INSERT INTO messages (conversation_id, role, body) VALUES ($1,$2,$3) RETURNING id",
    [params.id, role || "customer", body]
  );
  await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [params.id]);
  return Response.json({ id: rows[0].id });
}
