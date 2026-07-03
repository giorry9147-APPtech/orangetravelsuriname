# Presentatie — Orange Travel Booking Suite (talk track)

Spreektekst + uitleg om de demo te presenteren. Begin bij 0, eindig bij de demo.

---

## 0. Wat is dit dashboard? (opening)
"Dit is een **operationeel dashboard voor de boekingsverwerking van Orange Travel**.
Het brengt alle klantcontact, boekingen en beschikbaarheid samen op één plek, met een
AI-agent die 24/7 de meest voorkomende vragen beantwoordt. Doel: minder handwerk,
snellere reactietijd, en geen aanvraag die nog zoekraakt."

In één zin: **van losse berichten op WhatsApp/mail/social → naar één gestroomlijnde lijn
aanvraag → offerte → factuur → voucher → reservering.**

---

## 1. Het probleem (waarom dit dashboard bestaat)
Uit de intake kwamen 6 knelpunten:
1. Steeds dezelfde vragen beantwoorden (grootste tijdverlies)
2. Tijdverschil Europa — vragen komen 's nachts binnen
3. Boekingen handmatig verwerken uit e-mail, WhatsApp én website
4. Beschikbaarheid checken bij lodges
5. Aanvragen omzetten naar offertes/facturen/vouchers
6. Geen rapportages

Twee componenten dekken het leeuwendeel: de **AI-agent** (1+2) en de **unified inbox +
middleware** (3, 4, 5). Rapportage (6) ontstaat vanzelf doordat alles gestructureerd
wordt vastgelegd.

---

## 2. De architectuur — in lagen (het grote plaatje)
"Het is geen één-pakket-oplossing, maar een gelaagd systeem: integreer wat bestaat,
bouw bij wat ontbreekt."

1. **Intake** — alle kanalen (WhatsApp, e-mail, Instagram, webform, telefoon, agenten)
2. **Middleware** — normaliseert elk bericht en stuurt het door (in productie: n8n)
3. **CRM-kern** — gesprekken, deals, klanten, supplier-database (de "source of truth")
4. **AI-laag** — RAG-agent op Orange Travel's eigen data
5. **Documenten** — offerte/factuur/voucher automatisch genereren
6. **Betalingen** — betaal-link / Mopé / overschrijving
7. **Beschikbaarheid** — supplier-database + WhatsApp-checkflow

Het dashboard dat je ziet, is de zichtbare kant van laag 1, 3, 5 en 7.

---

## 3. Hoe wordt de AI gevoed? (RAG, stap voor stap)
RAG = Retrieval-Augmented Generation: de AI verzint niets, hij **haalt eerst de juiste
informatie op** en antwoordt daarmee.

Stap voor stap:
1. **Kennisbank** — alle tours, prijzen, seizoenen, FAQ en beleid staan in één bron
   (in de demo: `lib/knowledge.js`; in productie: gevoed vanuit de CRM/supplier-database).
2. **Context bouwen** — bij elke vraag wordt die kennis als tekst meegegeven aan het model.
3. **Strikte instructie** — de agent mág alleen die data gebruiken; weet hij iets niet,
   dan zegt hij dat eerlijk en escaleert naar een mens.
4. **Antwoord** — het model (Claude) genereert een accuraat, actueel antwoord in de taal
   van de klant (Nederlands/Engels).

Belangrijk om te benoemen: **geen verzonnen prijzen of tours.** Update je de kennisbank,
dan klopt de AI direct mee. Daarom is de AI zo betrouwbaar voor prijs-/beschikbaarheidsvragen.

---

## 4. Gaat het automatisch of verwerkt het systeem het zelf? (eerlijke uitleg)
Dit is de kernvraag. Het antwoord: **het systeem doet het zware werk, de mens bevestigt.**

Wat het systeem zelf doet:
- De **AI leest** het hele gesprek en **antwoordt** (op WhatsApp zelfs volledig automatisch).
- De **AI extraheert** bestemming, data, pax en budget uit het gesprek (kwalificatie).
- Het systeem **genereert** offerte/factuur/voucher uit de deal-data — geen overtypen.
- De **status schuift automatisch mee** door de flow bij elke stap.
- De **beschikbaarheidscheck** stuurt automatisch de WhatsApp-template en logt het antwoord terug.

Wat de mens (nu) doet:
- Op de knop drukken om te **bevestigen** (deal aanmaken, document genereren, versturen).

Dat is een **bewuste keuze**: zo houdt een medewerker controle. In een volledige
n8n-productie-opzet kun je elke stap óók 100% automatisch laten lopen — bv. bij élk
binnenkomend bericht automatisch een deal aanmaken. **Het is dus een instelling: hoeveel
je automatiseert vs. laat bevestigen.** Voor een reisbureau is "assisted" meestal gewenst,
zeker bij prijzen en beschikbaarheid.

---

## 5. De flow live — aanvraag → reservering
1. **Aanvraag** komt binnen in de unified inbox (welk kanaal dan ook).
2. **AI antwoordt** de eerste vragen (prijs, seizoen, FAQ) en kwalificeert.
3. Eén klik **"Maak deal (AI-kwalificatie)"** → gestructureerde deal met ingevulde velden.
4. **Itinerary** opbouwen (tours uit de catalogus) → prijs telt automatisch op.
5. **Beschikbaarheid** checken bij de lodge (WhatsApp-template, status terug in de deal).
6. **Offerte → Factuur → Voucher** met één klik genereren (printbaar/PDF).
7. **Status** staat nu op reservering — klaar. Alles ligt gestructureerd vast → rapportage.

---

## 6. Hoe koppel ik straks de kanalen aan de unified inbox?
Het principe is overal hetzelfde: **elk kanaal levert berichten af via een webhook (een
automatisch "belletje") of via een API.** Twee routes:

### Route A — Zelf koppelen (zoals de demo)
Per kanaal:
- **WhatsApp:** account bij een BSP (360dialog of Twilio) → WhatsApp Business-nummer
  registreren → webhook-URL + verify-token instellen → berichten komen binnen op
  `/api/whatsapp/webhook`. (Verify-handshake werkt al.)
- **Instagram / Facebook Messenger:** Meta Developer-account → Instagram Business-account
  koppelen → in de Meta-app de webhook-URL opgeven → Meta stuurt elk DM-bericht naar je
  webhook (zelfde mechanisme als WhatsApp, andere endpoint).
- **Webformulier:** op de website het formulier laten POST'en naar een webhook-URL →
  elke inzending wordt een gesprek. (Simpelste koppeling — gewoon de form-action.)
- **E-mail:** mailbox koppelen via IMAP (uitlezen) of Gmail/Outlook-API (push) → elke
  nieuwe mail wordt een gesprek.
- **Telefoon/SMS:** via Twilio → webhook.

In productie zit hier **n8n** tussen: het ontvangt alle webhooks, normaliseert de
verschillende formaten naar één structuur, en schrijft ze in de inbox/CRM.

### Route B — Kant-en-klaar platform (Respond.io / Trengo)
Daar koppel je kanalen met een paar klikken (inloggen bij Meta, mailbox autoriseren).
Geen eigen webhooks bouwen, wel een maandabonnement. Aanrader uit het rapport:
**Respond.io (Growth)** of **Trengo (Pro)**.

> Kernpunt voor de zaal: of je nu bouwt of koopt — **het mechanisme is altijd webhooks/API.**
> Onze demo laat de bouw-variant zien; de webhook is al productie-vormig.

---

## 7. Betalingen (eerlijk benoemen)
De grootste structurele horde: een in Suriname gevestigd bedrijf kan online creditcards
niet zomaar accepteren (geen Stripe/PayPal/WeTravel). Realistische route: een betaal-link
via een buitenlandse entiteit (Stripe Atlas) of een Merchant-of-Record, naast lokaal
Mopé / bankoverschrijving / POS. Dit is een aparte fase met juridisch/fiscaal advies.

---

## 8. Wat is af, en wat zijn de volgende stappen?
**Af (werkende demo):** unified inbox, live AI-agent + RAG, AI-kwalificatie, deal-flow,
documentgeneratie, supplier-/beschikbaarheidscheck, WhatsApp-webhook + simulator, dashboard.

**Volgende stappen voor productie:**
- Kanalen live koppelen (BSP voor WhatsApp; Meta voor Instagram; mailbox; webform)
- n8n als middleware + koppeling met het bestaande interne systeem
- Kennisbank vullen met echte, actuele tour-/prijs-/beschikbaarheidsdata
- Betaal-entiteit/MoR voor creditcards
- Hosting (EU/US), productiedatabase, gebruikerslogin, AVG/PCI

---

## 9. Demo-script (klikvolgorde — uit je hoofd)
1. **WhatsApp demo** → stel een vraag → directe AI-antwoord (knelpunt 1+2, dominante kanaal).
2. **"Bekijk in unified inbox"** → dat gesprek staat ertussen, naast e-mail/Instagram/web.
3. In de inbox → **🤖 Maak deal (AI-kwalificatie)** → AI vult bestemming/data/pax in (knelpunt 3).
4. **Deal** → tour toevoegen → **📲 beschikbaarheid checken** (knelpunt 4).
5. **Offerte → Factuur → Voucher** genereren + tonen (knelpunt 5).
6. **Dashboard** → klikbare KPI's, reactietijd, omzet & funnel per kanaal (knelpunt 6).

Afsluiter: "De AI vangt de herhaalvragen 24/7 op; de inbox + flow halen het handwerk uit
de verwerking. Samen: snellere reactietijd — precies de succesmeting die gevraagd was."
