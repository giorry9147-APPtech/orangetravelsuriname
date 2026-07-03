import crypto from "crypto";
import { q, one, ready } from "@/lib/db";
import { sendWhatsApp, whatsappConfigured } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LABEL = {
  offerte: "offerte",
  factuur: "factuur",
  voucher: "voucher",
  reisvoorwaarden: "algemene reisvoorwaarden",
  meeneemlijst: "meeneemlijst",
};

// Verstuur een document naar de klant: zet een net bericht met een publieke
// deel-link in het gesprek. Klaar om over de echte WhatsApp-BSP te gaan zodra
// die gekoppeld is; nu landt het in de unified inbox.
export async function POST(req, { params }) {
  await ready();
  const doc = await one("SELECT * FROM documents WHERE id = $1", [params.id]);
  if (!doc) return Response.json({ error: "not found" }, { status: 404 });

  let token = doc.share_token;
  if (!token) {
    token = crypto.randomBytes(16).toString("hex");
    await q("UPDATE documents SET share_token = $1 WHERE id = $2", [token, doc.id]);
  }

  const origin = new URL(req.url).origin;
  const link = `${origin}/d/${token}`;

  const deal = await one("SELECT * FROM deals WHERE id = $1", [doc.deal_id]);
  const label = LABEL[doc.type] || doc.type;
  const text = `Hallo${deal?.customer_name ? " " + deal.customer_name : ""}, hierbij je ${label} (${doc.number}) van Orange Travel:\n${link}\n\nJe kunt het openen, downloaden en printen. Vragen? Reageer gerust hier.`;

  let delivered = false;
  let channel = null;
  if (deal?.conversation_id) {
    const conv = await one("SELECT channel, customer_contact FROM conversations WHERE id = $1", [deal.conversation_id]);
    // Log het bericht in het gesprek (unified inbox)
    await q("INSERT INTO messages (conversation_id, role, body) VALUES ($1,'agent',$2)", [deal.conversation_id, text]);
    await q("UPDATE conversations SET last_message_at = now() WHERE id = $1", [deal.conversation_id]);
    delivered = true;
    channel = conv?.channel;
    // Verstuur ook echt over WhatsApp als dat kanaal is en het live gekoppeld is
    if (conv?.channel === "whatsapp" && conv?.customer_contact && whatsappConfigured()) {
      await sendWhatsApp(conv.customer_contact, text);
    }
  }

  await q("UPDATE documents SET sent_at = now() WHERE id = $1", [doc.id]);

  return Response.json({ ok: true, link, delivered, channel, whatsappLive: whatsappConfigured() });
}
