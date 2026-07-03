// Orange Travel — WhatsApp bridge (gratis, QR-scan via WhatsApp Web / Baileys).
//
// Draait als los, continu proces (op je computer of een always-on host).
// Inkomende WhatsApp-berichten -> POST naar de app-webhook -> AI-antwoord terug
// over WhatsApp. Uitgaande berichten (documenten/agent) worden uit de "outbox"
// van de app opgehaald en verstuurd.
//
// Start:  npm install  &&  npm start   (scan de QR met je telefoon)

import { makeWASocket, useMultiFileAuthState, DisconnectReason } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import pino from "pino";

const APP_URL = (process.env.APP_URL || "https://orange-travel-suriname.vercel.app").replace(/\/$/, "");
const SECRET = process.env.BRIDGE_SECRET || "";
const POLL_MS = Number(process.env.OUTBOX_POLL_MS || 4000);

const logger = pino({ level: "silent" });
const jidToPhone = (jid) => "+" + jid.split("@")[0];
const phoneToJid = (phone) => String(phone).replace(/[^\d]/g, "") + "@s.whatsapp.net";

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");
  const sock = makeWASocket({ auth: state, logger });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (u) => {
    const { connection, lastDisconnect, qr } = u;
    if (qr) {
      console.log("\n📲 Scan deze QR met WhatsApp op je telefoon:\n   (WhatsApp → Instellingen → Gekoppelde apparaten → Apparaat koppelen)\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") console.log("\n✅ Verbonden met WhatsApp. De AI-agent staat nu 24/7 aan.\n");
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      const reconnect = code !== DisconnectReason.loggedOut;
      console.log("⚠️  Verbinding gesloten." + (reconnect ? " Opnieuw verbinden…" : " Uitgelogd — verwijder de 'auth'-map en scan opnieuw."));
      if (reconnect) start();
    }
  });

  // Inkomende berichten -> app-webhook -> AI-antwoord terug
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const m of messages) {
      if (m.key.fromMe || !m.message) continue;
      const jid = m.key.remoteJid || "";
      if (jid.endsWith("@g.us") || jid.endsWith("@broadcast")) continue; // geen groepen
      const text = m.message.conversation || m.message.extendedTextMessage?.text;
      if (!text) continue;
      const name = m.pushName || jid.split("@")[0];
      try {
        const r = await fetch(`${APP_URL}/api/whatsapp/webhook`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ from: jidToPhone(jid), name, text, secret: SECRET }),
        });
        const data = await r.json().catch(() => ({}));
        if (data.reply) {
          await sock.sendMessage(jid, { text: data.reply });
          console.log(`💬 ${name}: "${text.slice(0, 40)}" → AI-antwoord verstuurd`);
        }
      } catch (e) {
        console.error("Fout bij verwerken bericht:", e.message);
      }
    }
  });

  // Uitgaande "outbox" (documenten/agent-berichten) periodiek ophalen en versturen
  setInterval(() => drainOutbox(sock), POLL_MS);
}

async function drainOutbox(sock) {
  try {
    const r = await fetch(`${APP_URL}/api/whatsapp/outbox?secret=${encodeURIComponent(SECRET)}`);
    if (!r.ok) return;
    const items = await r.json();
    if (!Array.isArray(items) || items.length === 0) return;
    const done = [];
    for (const it of items) {
      try {
        await sock.sendMessage(phoneToJid(it.to_number), { text: it.text });
        done.push(it.id);
        console.log(`📤 Outbox → ${it.to_number} verstuurd`);
      } catch (e) {
        console.error("Outbox-fout:", e.message);
      }
    }
    if (done.length) {
      await fetch(`${APP_URL}/api/whatsapp/outbox/ack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: done, secret: SECRET }),
      });
    }
  } catch {
    /* app tijdelijk onbereikbaar — volgende poll opnieuw */
  }
}

start();
