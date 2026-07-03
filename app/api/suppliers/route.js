import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await ready();
  const rows = await q(
    `SELECT id, name, type, location, whatsapp, rate_info, allotment, availability_status, notes,
       to_char(last_checked AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') AS last_checked
     FROM suppliers ORDER BY name ASC`
  );
  return Response.json(rows);
}

export async function POST(req) {
  await ready();
  const b = await req.json();
  const rows = await q(
    "INSERT INTO suppliers (name, type, location, whatsapp, rate_info, allotment, availability_status, notes) VALUES ($1,$2,$3,$4,$5,$6,'unknown',$7) RETURNING id",
    [b.name || "Nieuwe supplier", b.type || "", b.location || "", b.whatsapp || "", b.rate_info || "", b.allotment || 0, b.notes || ""]
  );
  return Response.json({ id: rows[0].id });
}
