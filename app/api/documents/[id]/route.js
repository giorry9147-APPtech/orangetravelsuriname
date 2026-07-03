import { one, ready } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  await ready();
  const doc = await one("SELECT * FROM documents WHERE id = $1", [params.id]);
  if (!doc) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json({ ...doc, payload: JSON.parse(doc.payload) });
}
