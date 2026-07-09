// Kennisbank voor de RAG AI-agent van Orange Travel Suriname.
// Tours komen live uit de `trips`-tabel (beheerd via /trips) zodat het
// reisbureau zelf de catalogus kan bijhouden; de agent leest daaruit.

import { q, ready } from "./db.js";

export const COMPANY = {
  name: "Orange Travel Suriname",
  location: "Paramaribo, Suriname",
  timezone: "America/Paramaribo (GMT-3)",
  languages: ["Nederlands", "Engels"],
  hours: "Ma-Vr 08:00-16:30 (Suriname-tijd, GMT-3)",
  email: "info@orangetravelsuriname.com",
  whatsapp: "+597 700-1234",
};

export const FAQ = [
  {
    q: "Welke valuta en betaalmethoden accepteren jullie?",
    a: "Prijzen zijn in USD. Europese klanten betalen via een veilige betaal-link (creditcard). Lokale klanten kunnen via Mopé, bankoverschrijving of POS betalen. Voor grote groepen is een internationale overschrijving (SWIFT) mogelijk.",
  },
  {
    q: "Heb ik een visum nodig voor Suriname?",
    a: "Veel reizigers hebben een toeristenkaart of e-visum nodig. Dit hangt af van je nationaliteit. Wij adviseren je graag op basis van je paspoort; check ook de officiële Surinaamse immigratiedienst.",
  },
  {
    q: "Wat is de beste reistijd?",
    a: "Suriname heeft een tropisch klimaat. Droge seizoenen (feb-apr en aug-nov) zijn ideaal voor regenwoudtochten. Galibi-schildpadden zie je maart t/m augustus.",
  },
  {
    q: "Welke vaccinaties zijn nodig?",
    a: "Gele koorts wordt aanbevolen/soms vereist, plus malariaprofylaxe voor het binnenland. Raadpleeg een reiskliniek. Wij zijn geen medische autoriteit.",
  },
  {
    q: "Kan een tour op maat gemaakt worden?",
    a: "Ja. We combineren tours, lodges en transfers tot een maatwerk-itinerary op basis van je data, groepsgrootte en budget. Geef je wensen door en we maken een voorstel.",
  },
  {
    q: "Wat is jullie annuleringsbeleid?",
    a: "Bij annulering tot 30 dagen voor vertrek: 90% restitutie. 14-30 dagen: 50%. Minder dan 14 dagen: geen restitutie. Aanbetaling van 25% bevestigt de boeking.",
  },
];

// Bouwt een compacte tekst-context op die als "retrieved knowledge" naar de
// LLM gaat. Tours worden live uit de database gelezen (elk request), zodat
// nieuw toegevoegde/aangepaste trips direct door de agent gebruikt worden.
export async function buildKnowledgeContext() {
  await ready();
  const trips = await q(
    "SELECT id, name, type, duration, price_per_person_usd, min_pax, highlights, includes, season FROM trips WHERE active = true ORDER BY id ASC"
  );
  const tours = trips.map(
    (t) =>
      `- ${t.name} [${t.id}] | type: ${t.type} | duur: ${t.duration} | vanaf $${t.price_per_person_usd} p.p. | min ${t.min_pax} pax | seizoen: ${t.season}\n  Hoogtepunten: ${t.highlights}\n  Inclusief: ${t.includes}`
  ).join("\n");

  const faq = FAQ.map((f) => `- V: ${f.q}\n  A: ${f.a}`).join("\n");

  return `BEDRIJF: ${COMPANY.name} (${COMPANY.location})
Openingstijden: ${COMPANY.hours}
Talen: ${COMPANY.languages.join(", ")}
Contact: ${COMPANY.whatsapp} / ${COMPANY.email}

TOURS & PRIJZEN:
${tours}

VEELGESTELDE VRAGEN:
${faq}`;
}
