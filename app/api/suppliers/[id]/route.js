import { q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  await ready();
  const b = await req.json();
  const allowed = ["name", "type", "location", "whatsapp", "rate_info", "allotment", "availability_status", "notes"];
  const sets = [];
  const vals = [];
  let n = 1;
  for (const k of allowed) {
    if (k in b) {
      sets.push(`${k} = $${n++}`);
      vals.push(b[k]);
    }
  }
  if (b.availability_status) sets.push("last_checked = now()");
  if (sets.length === 0) return Response.json({ ok: true });
  vals.push(params.id);
  await q(`UPDATE suppliers SET ${sets.join(", ")} WHERE id = $${n}`, vals);
  return Response.json({ ok: true });
}
