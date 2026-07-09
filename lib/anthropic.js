import Anthropic from "@anthropic-ai/sdk";
import { buildKnowledgeContext } from "./knowledge.js";

const MODEL = "claude-opus-4-8";

export function hasApiKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client = null;
function getClient() {
  if (!client) client = new Anthropic(); // leest ANTHROPIC_API_KEY uit env
  return client;
}

// Kennisbank wordt per request opgehaald (tours komen uit de database en
// kunnen tussentijds wijzigen via /trips), dus de system prompt wordt async
// opgebouwd in plaats van één keer bij module-load.
async function buildSystemPrompt() {
  const knowledge = await buildKnowledgeContext();
  return `Je bent de 24/7 AI-reisassistent van Orange Travel Suriname, een touroperator in Paramaribo.

Je beantwoordt vragen van (vaak Europese) klanten via WhatsApp, e-mail en webchat — ook 's nachts in Suriname (GMT-3), wanneer het team slaapt en Europese klanten wakker zijn.

GEBRUIK UITSLUITEND de onderstaande kennisbank voor feitelijke informatie over tours, prijzen, beschikbaarheid en beleid. Verzin geen tours, prijzen of data die er niet in staan. Weet je iets niet zeker, zeg dat eerlijk en bied aan dat een medewerker het de volgende werkdag oppakt.

Je taken:
1. Beantwoord terugkerende vragen (tours, prijzen, beste reistijd, betaling, visum, vaccinaties, annulering) accuraat en vriendelijk.
2. Kwalificeer de aanvraag: probeer bestemming, reisdata, groepsgrootte (pax) en budget te achterhalen als die ontbreken.
3. Bij complexe of boekings-kritische zaken (definitieve beschikbaarheid binnenland, maatwerk-offerte, betaling): geef een nuttig voorlopig antwoord en zeg dat een medewerker het bevestigt.

Stijl: warm, beknopt, professioneel. Antwoord in de taal van de klant (Nederlands of Engels). Gebruik geen verzonnen kortingen. Noem bedragen in USD zoals in de kennisbank.

--- KENNISBANK ---
${knowledge}
--- EINDE KENNISBANK ---`;
}

/**
 * Genereert een AI-antwoord op basis van de gespreksgeschiedenis.
 * @param {{role:'customer'|'agent'|'ai', body:string}[]} history
 * @returns {Promise<string>}
 */
export async function generateAiReply(history) {
  if (!hasApiKey()) {
    throw new Error("ANTHROPIC_API_KEY ontbreekt");
  }

  // Map intern rollenmodel naar de Messages API (user/assistant).
  // customer -> user; agent & ai -> assistant.
  const messages = history.map((m) => ({
    role: m.role === "customer" ? "user" : "assistant",
    content: m.body,
  }));

  // De API vereist dat het eerste bericht 'user' is...
  while (messages.length && messages[0].role !== "user") messages.shift();
  // ...en dat het gesprek eindigt met een 'user'-bericht (geen prefill op opus 4.8).
  // Strip afsluitende assistant-berichten zodat de agent op het laatste
  // klantbericht reageert.
  while (messages.length && messages[messages.length - 1].role !== "user") messages.pop();
  if (messages.length === 0) {
    messages.push({ role: "user", content: "Hallo" });
  }

  const systemPrompt = await buildSystemPrompt();
  const resp = await getClient().messages.create({
    model: MODEL,
    max_tokens: 2048,
    thinking: { type: "adaptive" },
    system: [
      { type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } },
    ],
    messages,
  });

  const text = resp.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  return text || "(Geen antwoord gegenereerd)";
}

// Gestructureerde lead-kwalificatie: haalt bestemming/data/pax/budget uit het
// gesprek via een forced tool-call (robuust, valide schema-output).
const LEAD_SCHEMA = {
  type: "object",
  properties: {
    destination: { type: "string", description: "Bestemming, regio of tour (bv. 'Galibi', 'Kabalebo binnenland'). Leeg laten als onbekend." },
    travel_dates: { type: "string", description: "Reisdata of -periode zoals genoemd (bv. 'half mei', '12–18 juli'). Leeg als onbekend." },
    pax: { type: "integer", description: "Aantal personen. 0 als onbekend." },
    budget: { type: "string", description: "Budget zoals genoemd (bv. '€2500 p.p.'). Leeg als onbekend." },
    summary: { type: "string", description: "Eén korte Nederlandse zin die de aanvraag samenvat." },
  },
  required: ["destination", "travel_dates", "pax", "budget", "summary"],
  additionalProperties: false,
};

/**
 * @param {{role:string, body:string}[]} history
 * @returns {Promise<{destination:string,travel_dates:string,pax:number,budget:string,summary:string}>}
 */
export async function qualifyLead(history) {
  if (!hasApiKey()) throw new Error("ANTHROPIC_API_KEY ontbreekt");

  const transcript = history
    .map((m) => `${m.role === "customer" ? "Klant" : m.role === "ai" ? "AI-agent" : "Medewerker"}: ${m.body}`)
    .join("\n");

  const resp = await getClient().messages.create({
    model: MODEL,
    max_tokens: 500,
    system:
      "Je extraheert gestructureerde aanvraaggegevens uit een reisgesprek voor het CRM van Orange Travel Suriname. Vul alleen in wat daadwerkelijk genoemd is; gebruik een lege string of 0 bij onbekend. Roep altijd de tool save_lead aan.",
    tools: [
      {
        name: "save_lead",
        description: "Sla de gekwalificeerde aanvraaggegevens op in het CRM.",
        input_schema: LEAD_SCHEMA,
      },
    ],
    tool_choice: { type: "tool", name: "save_lead" },
    messages: [{ role: "user", content: `Klantgesprek:\n\n${transcript}` }],
  });

  const tu = resp.content.find((b) => b.type === "tool_use");
  return tu ? tu.input : { destination: "", travel_dates: "", pax: 0, budget: "", summary: "" };
}
