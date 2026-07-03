import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// "ONLINE"-register: alle klanten/deals samengevoegd (vervangt de Excel-sheet).
export async function GET() {
  await ready();
  const rows = await q(
    `SELECT d.id, d.customer_name, d.destination, d.travel_dates, d.pax, d.status, d.budget,
       d.payment_status, d.payment_method, d.terms_signed,
       COALESCE(d.label, c.label) AS label,
       c.channel, c.customer_contact,
       (SELECT COALESCE(SUM(qty*unit_price),0)::float8 FROM deal_items i WHERE i.deal_id = d.id) AS total
     FROM deals d
     LEFT JOIN conversations c ON c.id = d.conversation_id
     ORDER BY d.id DESC`
  );
  return Response.json(rows);
}
