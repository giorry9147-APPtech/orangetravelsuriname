// Uitgaand WhatsApp versturen via de Meta Cloud API (of compatibele BSP).
// Activeert zodra WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID zijn gezet;
// zonder die keys draait de app gewoon door in demo-modus (skipped).

import { q } from "./db";

const API_VERSION = process.env.WHATSAPP_API_VERSION || "v21.0";

// Meta Cloud API (officiële route) geconfigureerd?
export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

// Bezorg een app-geïnitieerd bericht (documenten/agent) aan de klant:
// - officiële Meta-route → direct versturen
// - anders → in de outbox zetten, zodat de gratis QR-bridge het oppikt
export async function deliverWhatsApp(to, text) {
  if (whatsappConfigured()) {
    return sendWhatsApp(to, text);
  }
  await q("INSERT INTO wa_outbox (to_number, text) VALUES ($1,$2)", [to, text]);
  return { ok: true, queued: true };
}

// Meta verwacht een nummer zonder '+' en zonder spaties/leestekens.
function normalize(to) {
  return String(to || "").replace(/[^\d]/g, "");
}

/**
 * @returns {Promise<{ok:boolean, skipped?:boolean, id?:string, error?:string}>}
 */
export async function sendWhatsApp(to, text) {
  if (!whatsappConfigured()) return { ok: false, skipped: true };
  const num = normalize(to);
  if (!num) return { ok: false, error: "geen geldig nummer" };

  const url = `https://graph.facebook.com/${API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: num,
        type: "text",
        text: { preview_url: true, body: text },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.error?.message || `HTTP ${resp.status}` };
    }
    return { ok: true, id: data?.messages?.[0]?.id };
  } catch (e) {
    return { ok: false, error: e.message || "netwerkfout" };
  }
}
