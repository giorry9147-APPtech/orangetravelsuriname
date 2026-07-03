// Kennisbank voor de RAG AI-agent van Orange Travel Suriname.
// In productie zou dit uit de CRM/supplier-database komen; voor de demo
// is het een gestructureerde dataset die de agent als "retrieved context" krijgt.

export const COMPANY = {
  name: "Orange Travel Suriname",
  location: "Paramaribo, Suriname",
  timezone: "America/Paramaribo (GMT-3)",
  languages: ["Nederlands", "Engels"],
  hours: "Ma-Vr 08:00-16:30 (Suriname-tijd, GMT-3)",
  email: "info@orangetravelsuriname.com",
  whatsapp: "+597 700-1234",
};

export const TOURS = [
  {
    id: "brownsberg-2d",
    name: "Brownsberg Natuurpark — 2 dagen",
    type: "Natuur / regenwoud",
    duration: "2 dagen / 1 nacht",
    pricePerPersonUSD: 245,
    minPax: 2,
    highlights: [
      "Leo Val & Mazaroni-plateau",
      "Boswandelingen met lokale gids",
      "Overnachting in lodge met uitzicht over het stuwmeer",
    ],
    includes: ["Vervoer vanaf Paramaribo", "Gids", "Maaltijden", "Entreegelden"],
    season: "Hele jaar; beste in droge tijd (feb-apr, aug-nov)",
  },
  {
    id: "galibi-3d",
    name: "Galibi Zeeschildpadden — 3 dagen",
    type: "Natuur / kust",
    duration: "3 dagen / 2 nachten",
    pricePerPersonUSD: 410,
    minPax: 2,
    highlights: [
      "Nachtelijke schildpadden-excursie (leatherback/green turtle)",
      "Bezoek inheemse dorpen Christiaankondre & Langamankondre",
      "Boottocht over de Marowijne-rivier",
    ],
    includes: ["Boottransfer", "Gids", "Maaltijden", "Overnachting in guesthouse"],
    season: "Leg-/uitkomstseizoen schildpadden: maart t/m augustus",
  },
  {
    id: "kabalebo-5d",
    name: "Kabalebo Wildernis — 5 dagen",
    type: "Eco / wildernis (fly-in)",
    duration: "5 dagen / 4 nachten",
    pricePerPersonUSD: 1850,
    minPax: 2,
    highlights: [
      "Vlucht naar afgelegen Kabalebo Nature Resort",
      "Kano-, berg- en wandeltochten",
      "Vogelspotten (toekans, ara's), zwemmen in kreken",
    ],
    includes: ["Retourvlucht", "Volpension", "Alle excursies", "Gids"],
    season: "Hele jaar, weersafhankelijk",
  },
  {
    id: "city-paramaribo",
    name: "Paramaribo Stadstour — halve dag",
    type: "Cultuur / stad",
    duration: "4 uur",
    pricePerPersonUSD: 55,
    minPax: 1,
    highlights: [
      "UNESCO-binnenstad & houten architectuur",
      "Centrale Markt, Waterkant, synagoge naast moskee",
      "Fort Zeelandia",
    ],
    includes: ["Vervoer", "Gids", "Entreegelden"],
    season: "Hele jaar",
  },
  {
    id: "commewijne-bike",
    name: "Commewijne Plantage Fietstour — 1 dag",
    type: "Cultuur / actief",
    duration: "1 dag",
    pricePerPersonUSD: 95,
    minPax: 2,
    highlights: [
      "Veerboot over de Surinamerivier",
      "Fietsen langs historische koffie- en cacaoplantages",
      "Dolfijnen spotten bij zonsondergang (seizoensgebonden)",
    ],
    includes: ["Fiets", "Veerboot", "Gids", "Lunch"],
    season: "Hele jaar",
  },
];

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
// LLM gaat (prefix caching-vriendelijk: deze inhoud is stabiel per request).
export function buildKnowledgeContext() {
  const tours = TOURS.map(
    (t) =>
      `- ${t.name} [${t.id}] | type: ${t.type} | duur: ${t.duration} | vanaf $${t.pricePerPersonUSD} p.p. | min ${t.minPax} pax | seizoen: ${t.season}\n  Hoogtepunten: ${t.highlights.join("; ")}\n  Inclusief: ${t.includes.join(", ")}`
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
