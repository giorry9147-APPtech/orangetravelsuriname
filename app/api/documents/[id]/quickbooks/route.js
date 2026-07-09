import { one, q, ready } from "@/lib/db";
import { isConfigured, getConnection, pushInvoice } from "@/lib/quickbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Sync een factuur naar QuickBooks Online.
// - Echt verbonden (OAuth2) → push via de Invoice-API en bewaar de QBO-referentie.
// - Niet geconfigureerd/verbonden → demo-stub: markeer als gesynchroniseerd.
export async function POST(_req, { params }) {
  await ready();
  const doc = await one("SELECT * FROM documents WHERE id = $1", [params.id]);
  if (!doc) return Response.json({ error: "not found" }, { status: 404 });
  if (doc.type !== "factuur") {
    return Response.json({ error: "alleen facturen kunnen naar QuickBooks" }, { status: 400 });
  }

  const conn = isConfigured() ? await getConnection() : { connected: false };

  if (conn.connected) {
    try {
      const result = await pushInvoice(doc);
      await q("UPDATE documents SET synced_quickbooks = true, quickbooks_ref = $1 WHERE id = $2", [
        result.ref,
        params.id,
      ]);
      return Response.json({ ok: true, live: true, number: doc.number, ref: result.ref });
    } catch (e) {
      return Response.json({ error: e.message || "QuickBooks-push mislukt" }, { status: 502 });
    }
  }

  // Demo-stub (geen live koppeling)
  const ref = `QBO-${doc.number}`;
  await q("UPDATE documents SET synced_quickbooks = true, quickbooks_ref = $1 WHERE id = $2", [ref, params.id]);
  return Response.json({ ok: true, live: false, number: doc.number, ref });
}
