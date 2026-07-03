import { q, one, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  await ready();
  const deal = await one("SELECT * FROM deals WHERE id = $1", [params.id]);
  if (!deal) return Response.json({ error: "not found" }, { status: 404 });
  const items = await q(
    `SELECT i.*, s.name AS supplier_name, s.availability_status
     FROM deal_items i LEFT JOIN suppliers s ON s.id = i.supplier_id
     WHERE i.deal_id = $1 ORDER BY i.id ASC`,
    [params.id]
  );
  const documents = await q(
    `SELECT id, deal_id, type, number, synced_quickbooks, share_token, sent_at,
       to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS created_at
     FROM documents WHERE deal_id = $1 ORDER BY id DESC`,
    [params.id]
  );
  const total = items.reduce((sum, i) => sum + i.qty * i.unit_price, 0);
  return Response.json({ ...deal, items, documents, total });
}

export async function PATCH(req, { params }) {
  await ready();
  const b = await req.json();
  const allowed = [
    "customer_name", "destination", "travel_dates", "pax", "budget", "status", "notes",
    "label", "payment_method", "payment_status", "payment_amount", "terms_signed",
  ];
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
  await q(`UPDATE deals SET ${sets.join(", ")} WHERE id = $${n}`, vals);
  return Response.json({ ok: true });
}
