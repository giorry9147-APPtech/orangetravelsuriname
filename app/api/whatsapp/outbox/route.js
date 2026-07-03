import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(req) {
  const secret = process.env.BRIDGE_SECRET;
  if (!secret) return true; // geen secret ingesteld → open (lokaal gebruik)
  const url = new URL(req.url);
  return url.searchParams.get("secret") === secret;
}

// De QR-bridge haalt hier de te versturen berichten op.
export async function GET(req) {
  await ready();
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const rows = await q("SELECT id, to_number, text FROM wa_outbox WHERE sent_at IS NULL ORDER BY id ASC LIMIT 20");
  return Response.json(rows);
}
