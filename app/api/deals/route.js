import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await ready();
  const rows = await q(
    `SELECT d.*,
       (SELECT COALESCE(SUM(qty*unit_price),0)::float8 FROM deal_items i WHERE i.deal_id = d.id) AS total
     FROM deals d ORDER BY d.id DESC`
  );
  return Response.json(rows);
}

export async function POST(req) {
  await ready();
  const b = await req.json();
  const rows = await q(
    "INSERT INTO deals (conversation_id, customer_name, destination, travel_dates, pax, budget, status, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
    [
      b.conversation_id || null,
      b.customer_name || "Onbekend",
      b.destination || "",
      b.travel_dates || "",
      b.pax || 1,
      b.budget || "",
      b.status || "aanvraag",
      b.notes || "",
    ]
  );
  return Response.json({ id: rows[0].id });
}
