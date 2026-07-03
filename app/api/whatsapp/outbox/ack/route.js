import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// De bridge bevestigt welke berichten verstuurd zijn.
export async function POST(req) {
  await ready();
  const body = await req.json().catch(() => ({}));
  const secret = process.env.BRIDGE_SECRET;
  if (secret && body.secret !== secret) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const ids = Array.isArray(body.ids) ? body.ids.filter((n) => Number.isInteger(n)) : [];
  if (ids.length === 0) return Response.json({ ok: true, updated: 0 });
  await q(`UPDATE wa_outbox SET sent_at = now() WHERE id = ANY($1::int[])`, [ids]);
  return Response.json({ ok: true, updated: ids.length });
}
