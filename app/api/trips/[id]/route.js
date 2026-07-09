import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = ["name", "type", "duration", "price_per_person_usd", "min_pax", "highlights", "includes", "season", "active"];

export async function PATCH(req, { params }) {
  await ready();
  const b = await req.json();
  const sets = [];
  const vals = [];
  let n = 1;
  for (const k of ALLOWED) {
    if (k in b) {
      sets.push(`${k} = $${n++}`);
      vals.push(b[k]);
    }
  }
  if (sets.length === 0) return Response.json({ ok: true });
  vals.push(params.id);
  await q(`UPDATE trips SET ${sets.join(", ")} WHERE id = $${n}`, vals);
  return Response.json({ ok: true });
}

export async function DELETE(req, { params }) {
  await ready();
  await q("DELETE FROM trips WHERE id = $1", [params.id]);
  return Response.json({ ok: true });
}
