import { q, ready } from "@/lib/db";
import { generateAiReply, hasApiKey } from "@/lib/anthropic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  await ready();
  const { conversationId } = await req.json();
  if (!conversationId) return Response.json({ error: "conversationId required" }, { status: 400 });

  if (!hasApiKey()) {
    return Response.json(
      {
        error:
          "ANTHROPIC_API_KEY ontbreekt. Stel de key in (env) om de live AI-agent te gebruiken.",
      },
      { status: 503 }
    );
  }

  const history = await q("SELECT role, body FROM messages WHERE conversation_id = $1 ORDER BY id ASC", [
    conversationId,
  ]);

  try {
    const reply = await generateAiReply(history);
    const rows = await q(
      "INSERT INTO messages (conversation_id, role, body) VALUES ($1,'ai',$2) RETURNING id",
      [conversationId, reply]
    );
    await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [conversationId]);
    return Response.json({ id: rows[0].id, reply });
  } catch (e) {
    return Response.json({ error: e.message || "AI-fout" }, { status: 500 });
  }
}
