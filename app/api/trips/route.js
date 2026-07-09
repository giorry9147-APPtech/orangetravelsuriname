import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await ready();
  const rows = await q(
    `SELECT id, name, type, duration, price_per_person_usd, min_pax, highlights, includes, season, active
     FROM trips ORDER BY id ASC`
  );
  return Response.json(rows);
}

export async function POST(req) {
  await ready();
  const b = await req.json();
  const rows = await q(
    `INSERT INTO trips (name, type, duration, price_per_person_usd, min_pax, highlights, includes, season)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [
      b.name || "Nieuwe trip",
      b.type || "",
      b.duration || "",
      b.price_per_person_usd || 0,
      b.min_pax || 1,
      b.highlights || "",
      b.includes || "",
      b.season || "",
    ]
  );
  return Response.json({ id: rows[0].id });
}
