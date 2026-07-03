# Stappenplan — Orange Travel Suriname Booking Suite

Status van de werkende demo + wat er nog moet, gekoppeld aan de 6 knelpunten uit de intake.

---

## ✅ DEEL A — Gedaan (werkende demo)

### A1. Fundament
- [x] Project opgezet: **Next.js 14** + **SQLite** (`better-sqlite3`) + **@anthropic-ai/sdk**
- [x] Database met schema + automatische seed-data (`lib/db.js`)
- [x] Huisstijl/UI (oranje thema), navigatie, dashboard-layout
- [x] Draait lokaal: `npm run dev` → http://localhost:3000 (of `-p 3100`)

### A2. AI-agent — knelpunt #1 (dezelfde vragen) + #2 (tijdzone)
- [x] Kennisbank: tours, prijzen, FAQ, beleid (`lib/knowledge.js`)
- [x] Live **RAG-agent** op `claude-opus-4-8` met adaptive thinking (`lib/anthropic.js`)
- [x] Knop **🤖 AI-antwoord** in de inbox → agent antwoordt gegrond in de kennisbank
- [x] Nette fallback als de API-key ontbreekt (app blijft werken)

### A3. Unified inbox — knelpunt #3 (handmatige verwerking)
- [x] Eén inbox voor alle kanalen (WhatsApp / e-mail / webformulier / telefoon / reisagent)
- [x] Gesprekken bekijken, klant-/medewerkerberichten, AI-antwoord
- [x] Nieuwe aanvraag handmatig invoeren
- [x] **➕ Maak deal van dit gesprek** → aanvraag automatisch omgezet in een gestructureerde deal

### A4. Supplier-/beschikbaarheid — knelpunt #4
- [x] Supplier-/inventory-database (lodges, tarief, allotment, status)
- [x] Gesimuleerde **WhatsApp-template-flow** (📲 Check) met statussen bevestigd/gevraagd/vol
- [x] Check ook te starten **vanuit een deal**, antwoord wordt teruggelogd in het deal-Log

### A5. Deal-flow & documenten — knelpunt #5
- [x] Deal-flow: aanvraag → offerte → factuur → voucher → reservering (klikbare status)
- [x] Itinerary opbouwen uit de tourcatalogus + handmatige regels
- [x] Automatische **document-generatie** (offerte / factuur / voucher), printbaar/PDF, in huisstijl
- [x] Documentnummering (OFF/FAC/VCH-jaar-volgnr)

### A6. Rapportage — knelpunt #6
- [x] Dashboard met tellers (open gesprekken, deals, AI-antwoorden, checks)
- [x] **Gem. reactietijd**, **AI-respons buiten kantoortijd**, **pipeline-omzet**
- [x] Tabel **aanvragen / deals / omzet per kanaal**

---

## 🟡 DEEL B — Nog doen vóór de presentatie

- [ ] **API-key activeren**: `cp .env.local.example .env.local`, key invullen, server herstarten
      → daarna is de AI-agent écht live tijdens de demo
- [ ] **Demo doorlopen** (oefenrun): inbox → AI-antwoord → maak deal → beschikbaarheid checken
      → offerte/factuur/voucher → dashboard-rapportage
- [ ] (Optioneel) AI laat aanvraag **automatisch kwalificeren** (bestemming/data/pax/budget
      uit het gesprek halen en de deal vast invullen) — versterkt knelpunt #3
- [ ] (Optioneel) **Betalingen-module** als demo (betaal-link / Mopé / overschrijving, mock-status)

---

## 🔵 DEEL C — Nog doen voor échte productie (na akkoord)

Dit is de demo; voor live gebruik bij Orange Travel komt erbij:

### Intake & kanalen
- [ ] **WhatsApp Business API** via een BSP (360dialog / Respond.io / Trengo)
- [ ] **Unified inbox SaaS** kiezen en koppelen (Respond.io Growth of Trengo Pro)
- [ ] E-mail (IMAP/Gmail), Instagram/Facebook, webformulier-webhook aansluiten

### Middleware
- [ ] **n8n** opzetten als orkestrator (webhooks normaliseren → deal aanmaken → AI → documenten)
- [ ] Koppeling met het **bestaande interne systeem** van Orange Travel

### Data & documenten
- [ ] Kennisbank vullen met echte tours/prijzen/beschikbaarheid (i.p.v. demo-data)
- [ ] Documenten: **Travefy** integreren en/of eigen PDF-engine voor vouchers
- [ ] Supplier-portal/WhatsApp-flow voor echte lodges

### Betalingen (grootste structurele beperking)
- [ ] US/EU-entiteit (Stripe Atlas) of Merchant-of-Record voor EU-creditcards
- [ ] Lokaal: Mopé / bankoverschrijving / POS
- [ ] Verifiëren bij Republic Bank Suriname (EPay) / 2Checkout / Rapyd

### Techniek & beheer
- [ ] Hosting in cloud-regio (EU/US) i.p.v. lokaal
- [ ] Database naar productie-DB (PostgreSQL) i.p.v. SQLite
- [ ] Gebruikers-login & rechten, back-ups
- [ ] AVG/PCI: klantdata en betaalgegevens

---

## Snelle demo-volgorde (spiekbriefje)

1. **Dashboard** — toon knelpunten-oplossing + rapportage
2. **Inbox** — open WhatsApp-gesprek Anouk → **🤖 AI-antwoord** (knelpunt 1+2)
3. Zelfde gesprek → **➕ Maak deal** (knelpunt 3)
4. **Deal** — tours toevoegen → **📲 beschikbaarheid checken** (knelpunt 4)
5. **Offerte → Factuur → Voucher** genereren + printen (knelpunt 5)
6. Terug naar **Dashboard** — reactietijd & omzet per kanaal (knelpunt 6)
