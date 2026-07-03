import { q, ready } from "@/lib/db";
import { qualifyLead, hasApiKey } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  await ready();
  const { conversationId } = await req.json();
  if (!conversationId) return Response.json({ error: "conversationId required" }, { status: 400 });

  if (!hasApiKey()) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY ontbreekt — AI-kwalificatie vereist een geactiveerde agent." },
      { status: 503 }
    );
  }

  const history = await q("SELECT role, body FROM messages WHERE conversation_id = $1 ORDER BY id ASC", [
    conversationId,
  ]);
  if (history.length === 0) return Response.json({ error: "geen berichten" }, { status: 400 });

  try {
    const lead = await qualifyLead(history);
    return Response.json(lead);
  } catch (e) {
    return Response.json({ error: e.message || "AI-fout" }, { status: 500 });
  }
}
