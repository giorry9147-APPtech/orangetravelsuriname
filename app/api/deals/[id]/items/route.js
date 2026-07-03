import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req, { params }) {
  await ready();
  const b = await req.json();
  const rows = await q(
    "INSERT INTO deal_items (deal_id, supplier_id, description, qty, unit_price) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [params.id, b.supplier_id || null, b.description || "Item", b.qty || 1, b.unit_price || 0]
  );
  return Response.json({ id: rows[0].id });
}

export async function DELETE(req) {
  await ready();
  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get("itemId");
  if (itemId) await q("DELETE FROM deal_items WHERE id = $1", [itemId]);
  return Response.json({ ok: true });
}
