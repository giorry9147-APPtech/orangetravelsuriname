# Orange Travel Suriname — Booking Suite (demo)

Werkende demo van de hybride multi-channel boekingsoplossing uit `claudeai.md`:
unified inbox + **live Claude AI-agent (RAG)**, deal-flow met automatische documenten
(offerte → factuur → voucher), en supplier-/beschikbaarheidsbeheer.

Stack: **Next.js 14** (App Router) + **SQLite** (better-sqlite3) + **@anthropic-ai/sdk** (`claude-opus-4-8`).

## Starten

```bash
npm install
npm run dev          # http://localhost:3000  (of -p 3100 bij bezette poort)
```

De database (`data/orange-travel.db`) wordt automatisch aangemaakt en gevuld met
demo-data bij de eerste start. Verwijder dat bestand om opnieuw te seeden.

## AI-agent live zetten (voor de presentatie)

De agent draait op de echte Claude API. Activeer met een API-key:

```bash
cp .env.local.example .env.local
# zet je key in .env.local:  ANTHROPIC_API_KEY=sk-ant-...
# herstart de server
```

Zonder key blijft de hele app werken; alleen de knop **🤖 AI-antwoord** geeft een
nette melding dat de key ontbreekt. Met key beantwoordt de agent aanvragen 24/7,
gegrond in de kennisbank (`lib/knowledge.js`) — geen verzonnen prijzen of tours.

## Demo-scenario

1. **Unified Inbox** — open het gesprek met Anouk (WhatsApp). Klik **🤖 AI-antwoord**:
   de live agent beantwoordt de schildpadden-vraag met de juiste prijs/data uit de kennisbank.
   Toont de oplossing voor het tijdzone- + "steeds dezelfde vragen"-probleem.
2. **Deals & Documenten** — open deal #2 (Mark & Lisa). Voeg tours toe uit de catalogus,
   genereer een **Offerte**, dan **Factuur** en **Voucher** (printbaar/PDF). De status
   schuift mee in de flow: aanvraag → offerte → factuur → voucher → reservering.
3. **Beschikbaarheid** — klik **📲 Check** bij een lodge: de gesimuleerde WhatsApp-template
   gaat eruit en de status springt op "wacht op antwoord"; markeer als bevestigd/vol.

## Structuur

- `lib/db.js` — SQLite-schema + seed (CRM-kern, laag 3)
- `lib/knowledge.js` — kennisbank: tours, prijzen, FAQ (RAG-bron)
- `lib/anthropic.js` — live Claude RAG-agent (laag 4)
- `app/api/*` — middleware/API-laag (laag 2)
- `app/inbox` · `app/deals` · `app/suppliers` · `app/documents` — UI (laag 1/5/7)
