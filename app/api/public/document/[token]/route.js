import { one, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Publieke, alleen-lezen documentweergave via een onraadbaar token.
export async function GET(_req, { params }) {
  await ready();
  const doc = await one("SELECT type, number, payload FROM documents WHERE share_token = $1", [params.token]);
  if (!doc) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json({ type: doc.type, number: doc.number, payload: JSON.parse(doc.payload) });
}
