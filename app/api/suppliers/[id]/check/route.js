import { one, q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Simuleert de geautomatiseerde WhatsApp-beschikbaarheidscheck-flow.
export async function POST(req, { params }) {
  await ready();
  const { dates, pax } = await req.json().catch(() => ({}));
  const sup = await one("SELECT * FROM suppliers WHERE id = $1", [params.id]);
  if (!sup) return Response.json({ error: "not found" }, { status: 404 });

  const template = `Hallo ${sup.name}, beschikbaarheid voor ${dates || "de gevraagde datum"} voor ${pax || "X"} pax? — Orange Travel`;

  await q("UPDATE suppliers SET availability_status = 'pending', last_checked = now() WHERE id = $1", [params.id]);

  return Response.json({ ok: true, sentTemplate: template, status: "pending" });
}
