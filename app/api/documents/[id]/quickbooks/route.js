import { one, q, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Demo-stub voor de QuickBooks-koppeling: markeert de factuur als gesynchroniseerd.
// In productie: OAuth2 met QuickBooks Online + de Invoice-API (create/attach).
export async function POST(_req, { params }) {
  await ready();
  const doc = await one("SELECT * FROM documents WHERE id = $1", [params.id]);
  if (!doc) return Response.json({ error: "not found" }, { status: 404 });
  if (doc.type !== "factuur") {
    return Response.json({ error: "alleen facturen kunnen naar QuickBooks" }, { status: 400 });
  }
  await q("UPDATE documents SET synced_quickbooks = true WHERE id = $1", [params.id]);
  return Response.json({ ok: true, number: doc.number, ref: `QBO-${doc.number}` });
}
