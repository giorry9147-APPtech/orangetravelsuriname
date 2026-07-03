# Technische Architectuur voor Orange Travel (Suriname): Een Hybride Software-oplossing voor Multi-Channel Boekingsverwerking

## TL;DR
- **De kern van de oplossing is een modulaire, hybride architectuur**: integreer bewezen SaaS (een omnichannel-inbox met WhatsApp Business API, een itinerary/document-tool en een AI-laag) bovenop een zelfgebouwde middleware/orkestratielaag (n8n) die koppelt met het bestaande interne systeem van Orange Travel — niet één monolithisch pakket.
- **WhatsApp + AI lossen de twee grootste pijnpunten op**: een AI-agent (RAG) gevoed met tour-, prijs- en beschikbaarheidsinfo beantwoordt 24/7 terugkerende vragen (ook 's nachts vanuit Europa, GMT-3 vs. GMT+1/+2), terwijl een unified inbox alle kanalen (e-mail, WhatsApp, telefoon, webformulier, social, agenten) samenbrengt zodat elke aanvraag automatisch een gestructureerde "deal" wordt die tot offerte/factuur/voucher/reservering leidt.
- **Creditcardbetalingen vereisen een buitenlandse entiteit**: Suriname-gevestigde bedrijven kunnen géén Stripe, WeTravel-payout of PayPal-merchant gebruiken, en First Atlantic Commerce/Powertranz dekt Suriname niet; de realistische route is een betaal-link via een US/EU-entiteit (Stripe Atlas) of een Merchant-of-Record, naast lokale POS/Mopé en bankoverschrijving.

## Key Findings

1. **Geen kant-en-klaar pakket past perfect**; de beste aanpak is "integreer wat bestaat, bouw bij wat ontbreekt". Bestaande tour-operator-suites (Tourplan, Lemax, Tourwriter) zijn óf te zwaar/duur óf niet gebouwd voor WhatsApp-first multi-channel intake in een markt als Suriname.
2. **De WhatsApp Business Platform (Meta) is de spil.** Sinds 1 november 2024 zijn "service"-conversaties (klant-geïnitieerd) gratis voor alle bedrijven, en sinds de overstap naar per-bericht-prijzen op 1 juli 2025 zijn alle niet-template-berichten gratis binnen het open 24-uurs klantenservicevenster (dat met elk nieuw klantbericht reset). Alleen uitgaande templates buiten dat venster kosten geld. Dit maakt 24/7 AI-beantwoording van binnenkomende vragen vrijwel gratis.
3. **Een unified inbox (Trengo of Respond.io) is de aangewezen integratielaag voor klantcommunicatie** — beide ondersteunen WhatsApp, e-mail, Instagram/Facebook, SMS en webchat als één inbox, met API's/webhooks en ingebouwde AI-agenten.
4. **Beschikbaarheid bij lokale lodges zonder eigen systeem blijft deels handmatig**, maar kan gestructureerd worden via een eigen supplier-database + een lichte supplier-portal/WhatsApp-template-flow; volwaardige channel managers (SiteMinder, Cloudbeds) zijn gericht op hotels met een PMS en niet op kleine lodges in het binnenland.
5. **Document-automatisering (offerte/factuur/voucher/itinerary) is grotendeels op te lossen met een bestaande tool als Travefy** (drag-and-drop itinerary, 1-klik facturen, API, mobiele app) of een zelfgebouwde template/PDF-engine gevoed vanuit de middleware.
6. **Betalingen zijn de grootste structurele beperking.** Suriname staat expliciet op Stripe's niet-ondersteunde lijst; WeTravel ondersteunt geen SRD-uitbetaling; PayPal-ontvangst werkt niet in Suriname; en FAC/Powertranz dekt Suriname niet. Creditcardacceptatie online vergt een buitenlandse entiteit of Merchant-of-Record.

## Details

### A) Hoe professionele reisbureaus / touroperators dit oplossen

De software-markt valt uiteen in een paar categorieën, en het is belangrijk te begrijpen welke categorie bij Orange Travel past (een klein, multi-day/FIT-georiënteerd bureau met 10–30 aanvragen/week, 4–6 medewerkers).

**Categorie 1 — Tour Operator ERP / DMC-suites (zwaar, B2B-volume):**
- **Tourplan**: een volledig geïntegreerd ERP met ingebouwde travel-specifieke boekhouding (grootboek, crediteuren/debiteuren). Geschikt voor wholesalers/DMC's met hoog volume en complexe accounting, maar wordt breed omschreven als "clunky and antiquated, slow to learn", vereist lange contracten en is te zwaar voor kleine/middelgrote FIT-operators. **Niet geschikt voor Orange Travel.**
- **Lemax**: all-in-one voor mid-to-large touroperators/DMC's — itinerary builder, sales-automatisering (van inquiry → quote → invoice → confirmation), B2C-boekingsengine, B2B-agentportal, supplier-extranet (B2S). Krachtig maar complexe implementatie en steile leercurve; gebruikers rapporteren API-connectiviteitsproblemen. Overkill voor 10–30 aanvragen/week.
- **Tourwriter**: gebouwd voor boutique-operators en DMC's die maatwerk multi-day itineraries maken (teams van 2–50). Sterke supplier-library, itinerary builder met automatische marges/commissies, omzet itinerary om in supplier-boekingsverzoeken en facturen. Dichter bij Orange Travel's profiel; relevant als "back-office/itinerary-kern" maar lost het multi-channel intake-probleem niet op.

**Categorie 2 — Booking/Reservation systemen voor tours & activiteiten (lichter, B2C):**
- **Rezdy** ($49–$249/mnd + ~3% boekingsfee; API & webhooks vanaf het Expansion-plan): sterk in OTA-distributie, channel manager (RezdyConnect API), realtime beschikbaarheid, geautomatiseerde communicatie.
- **Bókun** (Tripadvisor; vanaf $49/mnd): goede Viator/Tripadvisor-integratie, channel manager, API.
- **Checkfront** (gefuseerd met Rezdy; ~$99/mnd of 3%): 100+ features, 50+ integraties + API, geen ingebouwde CRM maar koppelt met HubSpot/Zoho, betaalt via Stripe.
- **FareHarbor** (Booking.com; geen maandfee maar ~6% boekingsfee): gratis instap, maar hoge fee en betaalt via Stripe.
- **Peek Pro / Xola / TrekkSoft / Regiondo / Ventrata / Orioly**: vergelijkbare activiteiten-boekingssystemen, primair voor losse/dag-activiteiten en walk-up tickets.

Deze categorie is sterk voor **gestandaardiseerde, online-boekbare dag-tours**, maar minder voor maatwerk multi-day reizen die via persoonlijk contact (WhatsApp/e-mail) tot stand komen — precies Orange Travel's werkwijze. Belangrijk knelpunt: bijna allemaal leunen ze op **Stripe** als betaalprocessor, wat in Suriname niet werkt (zie F).

**Categorie 3 — Travel-agent/itinerary & CRM-tools (licht, advies-gedreven):**
- **Travefy**: werd "voted #1 in Itinerary, CRM, and Website Builder by hosted advisors in the 2025 Host Agency Review survey". Drag-and-drop itinerary builder, content-library, **CRM met 1-klik branded facturen** (betaalschema's en T&C's), een PCI-compliant creditcard-betaallink, e-mail-integratie, commissietracking, mobiele client-app, forms, **en een API** om quotes/boekingen te importeren en automatisch itineraries te genereren. Past uitstekend als document-/itinerary-laag. (Exacte per-gebruiker-prijs staat niet op de prijspagina; verifieer bij Travefy sales.)
- **WeTravel**: all-in-one voor multi-day reizen — trip pages, betalingen, betaalplannen, supplier-payouts. **Cruciale beperking: ondersteunt geen SRD-uitbetaling** (zie F).
- **TourCMS** (Palisis): online booking + channel management + CRM, met een volwaardige **XML/Marketplace API** (create enquiry, tour show, availability, create booking, log payment). Sterke kandidaat als "boekings/enquiry-backbone" met API voor maatwerk-koppeling; integreert met Spreedly voor vele payment gateways.
- **mTrip**: white-label document-automatisering (vouchers, tickets, branded app) na de boeking; geen CRM.

**Automatische generatie van offertes/facturen/vouchers/boekingen**: Lemax, Tourwriter, TourCMS, Travefy en WeTravel bieden dit allemaal in verschillende mate. Travefy en TourCMS combineren dit het beste met API-toegang voor integratie in een eigen systeem.

### B) Multi-channel intake & unificatie (het kernprobleem)

Het kernprobleem van Orange Travel — aanvragen komen via e-mail, WhatsApp, telefoon, webformulier, social media en reisagenten binnen en moeten handmatig verwerkt worden — wordt opgelost met een **omnichannel/unified inbox** als centrale intake-laag.

**WhatsApp Business API / Platform (Meta) — het dominante kanaal in Suriname:**
WhatsApp is in Suriname (en richting Europese klanten) het dominante kanaal. Meta biedt geen directe UI; je hebt een **Business Solution Provider (BSP)** nodig. Opties:
- **360dialog**: directe Cloud API-toegang, abonnement (vanaf ~€49/mnd) met **nul markup** op Meta-berichtkosten; ideaal voor developer-gestuurde of kostenbewuste high-volume teams. Geen ingebouwde inbox/AI.
- **Twilio**: pay-as-you-go, maximale flexibiliteit via API, sterke docs; vereist developers, geen visuele inbox.
- **Wati**: WhatsApp-first, no-code, gedeelde inbox vanaf ~$49–$99/mnd voor kleine teams; ~20% markup op Meta-berichten.
- **Respond.io / Trengo / Sleekflow / MessageBird(Bird)**: full-platform omnichannel met inbox + AI.

Voor een klein team (4–6) zonder eigen DevOps zijn **Trengo** of **Respond.io** de pragmatische keuze omdat ze BSP-toegang, inbox én AI bundelen.

**E-mail, webformulier en social integreren:**
- **E-mail**: via IMAP of Gmail/Outlook API gekoppeld aan de inbox (Trengo/Respond.io ondersteunen dit native).
- **Webformulier**: stuurt via **webhook** naar de middleware (n8n) of direct naar de inbox/CRM als nieuwe conversatie/deal.
- **Social (Instagram/Facebook Messenger)**: via Meta-integratie native in Trengo/Respond.io.
- **Telefoon**: VoIP-kanaal (Trengo ondersteunt voice) of handmatige log-entry; gesprekken kunnen als taak/deal worden vastgelegd.
- **Reisagenten**: via een apart e-mail/WhatsApp-kanaal of een lichte B2B-formulier-/portal-flow die ook in de inbox/CRM landt.

**Unified inbox / omnichannel tools (concreet):**
- **Trengo** (Nederlands bedrijf, official WhatsApp Business Partner): consolideert WhatsApp, e-mail, social, voice, livechat, SMS in één inbox; AI-agent claimt tot 80% van repetitieve conversaties te automatiseren; goede API + betrouwbare webhooks; travel-templates. Prijs (per trengo.com/prices): **Boost €299/mnd bij jaarcontract (€349 maand-tot-maand) voor 10 users met 6.000 conversaties/jaar; Pro €499/mnd bij jaarcontract (€599 maand-tot-maand) voor 20 users met 18.000 conversaties/jaar.** Let op: **Boost heeft géén API-toegang — API vereist het Pro-plan.** Trengo geeft de WhatsApp/Meta-kosten 1-op-1 zonder markup door. De per-maand- (i.p.v. per-user-) structuur is relatief inefficiënt voor een team van 4–6.
- **Respond.io**: sterke omnichannel + autonome AI-agenten getraind op eigen kennisbronnen. Prijs (per respond.io/pricing): **Growth $159/mnd bij jaarbetaling voor 5 users + 1.000 Monthly Active Contacts; extra seats $20/user, extra contacts $12/100 MAC.** Het Starter-plan ($79/mnd) mist AI/automatisering/workflows. Respond.io geeft Meta's conversatiekosten **zonder markup** door (tegenover bijv. Wati's ~20% markup). Goede fit voor WhatsApp-first sales/support en — gezien de per-user-prijs en inbegrepen AI op het Growth-plan — kosteneffectiever voor een team van 4–6 dan Trengo.
- **Front / Missive**: meer e-mail-/samenwerking-gericht (Missive vanaf ~$14–$15/user/mnd is het goedkoopst), minder WhatsApp-first.

**Aanbeveling B**: Respond.io (Growth-plan) als intake-/communicatielaag, met WhatsApp als eersteklas kanaal; Trengo als Nederlandstalig/EU-alternatief mits het Pro-plan wordt genomen voor API-toegang.

### C) AI / automatisering voor terugkerende vragen & tijdzoneprobleem

Het grootste tijdverlies ("steeds dezelfde vragen over tours, prijzen, beschikbaarheid") én het tijdzoneprobleem (Europa vraagt 's nachts in Suriname, GMT-3) worden samen opgelost met een **24/7 AI-agent op basis van RAG (Retrieval-Augmented Generation)**.

**Hoe RAG werkt**: een LLM haalt vóór het antwoorden relevante informatie op uit een eigen kennisbank (tour-beschrijvingen, prijslijsten, beschikbaarheid, FAQ's, annuleringsvoorwaarden) en genereert daarmee een accuraat, actueel antwoord — zonder het model te hertrainen. Dit voorkomt "hallucinaties" en houdt antwoorden grounded in Orange Travel's eigen data. De architectuur bestaat uit een kennisbank, een retriever (vector-search), een integratielaag en de generator (LLM).

**Toepassing op het tijdzoneprobleem**: een Europese klant die om 23:00 (Suriname) / 03:00 (Europa) een vraag stelt over een tourprijs of beschikbaarheid krijgt direct een AI-antwoord via WhatsApp/webchat. Branche-data: een groot deel van het reisonderzoek gebeurt 's avonds/in het weekend; bedrijven met AI-chatbots vangen substantieel meer after-hours leads. De AI kwalificeert de aanvraag (bestemming, data, groepsgrootte, budget), beantwoordt FAQ's, en escaleert complexe of boekings-kritische zaken naar een mens met volledige context.

**Concrete AI-componenten/platforms:**
- **Ingebouwde AI in de inbox**: Respond.io "AI Agents" (te trainen op eigen kennisbronnen) of Trengo "AI HelpMate".
- **Travel-specifieke chatbots**: Tars, MyTrip.AI, NimbleBiz.ai, Chat Data — gericht op lead-kwalificatie en itinerary-vragen, met WhatsApp/Instagram-deployment en mens-overdracht.
- **Zelfgebouwde RAG-agent**: een LLM (bv. via OpenAI/Anthropic API) + vector-database, georkestreerd in n8n, gevoed met Orange Travel's tour-/prijs-/beschikbaarheidsdata. Geeft maximale controle en meertaligheid (Nederlands/Engels/andere).

**Belangrijk**: de meeste travel-chatbot-claims over conversiestijging (bv. "15–35% meer leads", "340% ROI") komen uit marketingmateriaal van de leveranciers zelf en moeten als indicatief, niet bewezen, worden behandeld.

### D) Beschikbaarheidsbeheer bij lodges en touroperators

Dit is een van de grootste frustraties ("het controleren van beschikbaarheid bij lodges en touroperators"). De realiteit: veel lokale Surinaamse lodges (vooral in het binnenland) hebben **geen eigen digitaal systeem**, dus volledige API-koppeling is vaak niet mogelijk.

**Hoe professionals dit oplossen:**
- **Channel managers** (SiteMinder, Cloudbeds, RezGain, eZee) synchroniseren realtime beschikbaarheid/prijzen tussen een hotel-PMS en distributiekanalen/OTA's. **Beperking voor Orange Travel**: deze tools verdienen aan hotels en vereisen dat de lodge een PMS/systeem heeft; ze zijn niet bedoeld voor kleine lodges zonder systeem.
- **Supplier-extranet / portal**: de tour operator biedt een lichte web-/extranet-omgeving waar suppliers hun beschikbaarheid en prijzen zelf bijhouden. Werkt alleen als de supplier meewerkt.
- **Allotments**: de operator koopt vooraf blokken (kamers/plaatsen) in en beheert die in het eigen systeem; suppliers worden handmatig (vaak per e-mail/WhatsApp) geïnformeerd over reserveringen.
- **In-house inventory met caching**: statische content (beschrijvingen, foto's) en semi-statische beschikbaarheid worden in het eigen systeem opgeslagen.

**Aanbevolen aanpak voor Orange Travel (hybride):**
1. Bouw een **eigen supplier-/inventory-database** (deel van de CRM-kern) met per lodge/touroperator: contactgegevens, tarieven, allotments en een "laatst bevestigde beschikbaarheid"-status (requested/confirmed/pending).
2. Automatiseer de **beschikbaarheidscheck** via een gestructureerde WhatsApp-template-flow (via de Business API): bij een aanvraag stuurt de middleware automatisch een vooraf-goedgekeurde template naar de lodge ("Beschikbaarheid [datum] voor [X pax]?") en logt het antwoord terug in de deal. Dit vervangt het handmatige heen-en-weer.
3. Voor suppliers die wél een systeem hebben (grotere lodges/operators), gebruik een API/channel-manager-koppeling waar mogelijk.

### E) Document-automatisering (offertes, facturen, vouchers, itineraries)

Het verwerken van aanvragen tot **offertes, facturen, vouchers en reserveringen** is volgens de intake het grootste tijdverlies. Twee routes:

**Route 1 — Integreer een bestaande tool:**
- **Travefy**: drag-and-drop itinerary builder, **1-klik branded facturen** (auto-import van itinerary-items, betaalschema's, T&C's), content-library, e-mail-integratie, mobiele client-app, en een **API** om quotes/boekingen te importeren. Sterkste kant-en-klare kandidaat voor offerte/itinerary/factuur.
- **mTrip / TourCMS**: vouchers, tickets en confirmaties; TourCMS genereert vouchers bij confirmed bookings via de API.
- **WeTravel**: trip pages + facturen + betaalplannen (maar SRD-payout-beperking).

**Route 2 — Zelfbouw (maximale controle, integreert in eigen systeem):**
- Een **template-engine + PDF-generator** (bv. een document-service met HTML→PDF, of een tool als Carbone/WeasyPrint/DocRaptor) gevoed vanuit de middleware. De deal-data (klant, tour, prijzen, supplier-bevestiging) wordt automatisch in offerte-, factuur- en voucher-templates gegoten. Dit sluit naadloos aan op het bestaande interne systeem en houdt de huisstijl volledig in eigen hand.

**Aanbeveling E**: begin met Travefy voor itinerary/offerte/factuur (snelle winst, lage bouwkost), en bouw later een eigen PDF-voucher-generator in de middleware als de huisstijl/voucher-eisen dat vereisen.

### F) Betalingen inclusief creditcard (Surinaamse/internationale context)

Dit is de meest beperkende factor en vereist eerlijkheid: **een in Suriname gevestigd bedrijf kan online creditcardbetalingen niet zomaar lokaal accepteren.**

**Wat NIET werkt voor een Suriname-gevestigde merchant:**
- **Stripe**: Suriname staat expliciet op de niet-ondersteunde landenlijst (naast o.a. Afghanistan, Haïti, Iran, Venezuela). Stripe is volledig self-service in slechts ~46 landen; een Surinaams bedrijf kan dus geen Stripe-account openen. Dit raakt indirect alle tour-software die op Stripe leunt (Checkfront, FareHarbor, Rezdy, WeTravel).
- **WeTravel**: ondersteunt geen uitbetaling in SRD (Surinaamse dollar) en leunt op Stripe.
- **PayPal**: ontvangen/uitbetalen van commerciële betalingen wordt in Suriname niet ondersteund (alleen betalen/koppelen van een kaart om te betalen).
- **First Atlantic Commerce / Powertranz**: FAC (omgedoopt tot Powertranz, gevestigd op Bermuda, opgericht 1998) bedient naar eigen zeggen "merchants and acquiring banks across 21 Caribbean countries and Central America" met 20+ geïntegreerde banken in 30 landen — maar **Suriname zit niet in hun coverage** en geen enkele Surinaamse bank is partner.

**Wat lokale Surinaamse banken wél bieden** (vooral fysiek/lokaal, niet online-acquiring):
- **Fysieke POS-terminals**: DSB, Hakrinbank, Finabank en Republic Bank Suriname bieden POS-terminals voor in-person kaart-/pinbetalingen — maar geen publiek geadverteerde online e-commerce gateway/virtual POS.
- **DSB Creditcard (Mastercard)** en Finabank Visa/Mastercard: kaart-*uitgifte* aan klanten, niet merchant-acquiring online.
- **Mopé** (Hakrinbank): mobiele wallet/QR, gratis, koppelt aan Surinaamse bankrekeningen (SRD/USD/EUR), ook bruikbaar vanuit Nederland richting Suriname. Goed voor lokale en NL-Surinaamse betalingen, niet voor Europese creditcards.
- **Uni5Pay+ (SCB) / Mopé**: lokale wallets en QR-betalingen.
- **Republic Bank "EPay"**: een e-commerce-oplossing die Republic Bank in Trinidad & Tobago en Grenada aanbiedt, maar **niet vermeld op de Suriname-site** — de moeite waard om rechtstreeks bij Republic Bank Suriname Merchant Services na te vragen of dit lokaal geactiveerd kan worden.

**Realistische routes voor Europese creditcardbetalingen:**
1. **Buitenlandse entiteit + Stripe (Stripe Atlas)**: richt een US LLC (of EU-entiteit) op; daarmee kan Orange Travel Stripe gebruiken om EU-kaarten online te accepteren via betaal-links die in de WhatsApp/inbox-flow worden gestuurd. Meest geciteerde legale route.
2. **Merchant-of-Record (bv. Dodo Payments)**: een MoR neemt de juridische/fiscale verantwoordelijkheid en accepteert kaarten/Apple Pay/Google Pay; de seller-of-record is dan een buitenlandse constructie.
3. **2Checkout/Verifone of Rapyd**: claimen brede landdekking (200+ resp. 70+ landen); Suriname-merchant-eligibility is echter **niet bevestigd** en moet direct met sales worden geverifieerd vóórdat erop wordt gebouwd.
4. **Lokaal bewijs dat het kan**: een grote Surinaamse retailer (Kirpalani's) accepteert internationale creditcards online (PCI-compliant), vrijwel zeker via een offshore/buitenlandse acquirer — wat bevestigt dat de buitenlandse-entiteit-route in de praktijk werkt.

**Aanbeveling F (gelaagd betaalmodel):**
- **Europese klanten**: creditcard via betaal-link (Stripe via US/EU-entiteit of MoR).
- **Lokale/NL-Surinaamse klanten**: Mopé, lokale bankoverschrijving, POS.
- **Grote bedragen/groepen**: internationale bankoverschrijving (SWIFT).

### G) Technische referentiearchitectuur & integratie-aanpak

**Uitgangspunt**: "integreer wat bestaat, bouw bij wat ontbreekt", met integratie in het bestaande interne systeem van Orange Travel. De architectuur is modulair en gelaagd, verbonden via API's en webhooks, met **n8n** als centrale orkestratie-/middlewarelaag.

**Laag 1 — Intake/Channels (integreren):**
- WhatsApp Business API (via BSP: 360dialog of geïntegreerd in Respond.io/Trengo)
- E-mail (IMAP/Gmail/Outlook API), Instagram/Facebook Messenger (Meta), webformulier (webhook), telefoon (VoIP/log), reisagenten (apart kanaal).
- → Alles landt in de **unified inbox** (Respond.io of Trengo).

**Laag 2 — Integratie/Middleware (zelf bouwen/configureren):**
- **n8n** (open-source, self-hosted of cloud) als orkestrator: ontvangt webhooks van alle kanalen, normaliseert data, roept de AI-laag aan, schrijft naar de CRM/database-kern, triggert document-generatie en supplier-beschikbaarheidschecks, en koppelt met het bestaande interne systeem. n8n rekent per workflow-executie (voorspelbare kosten) en heeft een native WhatsApp Business Cloud-node + HTTP-request-node voor elke REST API. Voor productie: queue-mode met Redis, snelle 200-respons op webhooks om dubbele verwerking te voorkomen.

**Laag 3 — CRM/Database-kern (hybride: bestaand systeem + bijbouwen):**
- Het bestaande interne systeem blijft de "source of truth" waar mogelijk; een uitbreiding/database houdt klantprofielen, deals (aanvraag → offerte → boeking → factuur → voucher), en de **supplier-/inventory-database** bij (lodges, tarieven, allotments, beschikbaarheidsstatus).
- Alternatief/aanvulling: TourCMS of Travefy als CRM/booking-backbone via hun API's.

**Laag 4 — AI-laag (integreren + bijbouwen):**
- RAG-agent (LLM + vector-database) gevoed met tour-/prijs-/beschikbaarheidsdata; ingezet via de inbox-AI (Respond.io/Trengo) of een zelfgebouwde n8n+LLM-flow. 24/7 beantwoording, lead-kwalificatie, escalatie naar mens.

**Laag 5 — Document-generatie (integreren of bijbouwen):**
- Travefy (API) voor itinerary/offerte/factuur, en/of een zelfgebouwde HTML→PDF-engine in de middleware voor vouchers in huisstijl.

**Laag 6 — Betalingen (integreren via buitenlandse entiteit):**
- Stripe (via US/EU-entiteit) of MoR voor EU-creditcards via betaal-links; Mopé/POS/bankoverschrijving lokaal. Betaalstatus via webhook terug naar de deal in de CRM-kern.

**Laag 7 — Beschikbaarheidsbeheer (bijbouwen):**
- Supplier-database + geautomatiseerde WhatsApp-template-flow voor beschikbaarheidschecks; API-koppeling waar suppliers een systeem hebben.

**Wat integreren vs. zelf bouwen (samenvatting):**

| Component | Integreren (bestaande SaaS) | Zelf bouwen / configureren |
|---|---|---|
| Kanalen-intake | WhatsApp BSP, Respond.io/Trengo | Webhook-koppelingen webformulier/agenten |
| Middleware/orkestratie | n8n (open-source) | Workflows, datanormalisatie, koppeling intern systeem |
| CRM/inventory | TourCMS/Travefy (optioneel) | Uitbreiding intern systeem + supplier-database |
| AI | Inbox-AI / LLM-API | RAG-pipeline + kennisbank |
| Documenten | Travefy | PDF-voucher-engine |
| Betalingen | Stripe (US/EU-entiteit)/MoR/Mopé | Betaalstatus-webhooks |
| Beschikbaarheid | Channel manager (waar mogelijk) | Supplier-portal/WhatsApp-flow |

**Infrastructuur & lokale context**: Telesur is de enige aanbieder van vaste breedband; vaste infrastructuur is redelijk betrouwbaar in het kustgebied (Paramaribo) maar zwak in het binnenland; mobiele penetratie is hoog (veel Surinamers hebben meerdere lijnen). Hosting van de middleware/AI het beste in een cloud-regio met goede connectiviteit (EU of US), met de unified inbox als SaaS, zodat een instabiele lokale verbinding de 24/7 AI-beantwoording niet platlegt.

## Recommendations

**Fase 1 — Quick wins (eerste 4–8 weken): los de twee grootste pijnpunten op.**
1. Zet **WhatsApp Business API op via een BSP** en koppel alle kanalen (WhatsApp, e-mail, social, webformulier) aan **één unified inbox** (Respond.io Growth-plan aanbevolen voor een team van 4–6 vanwege per-user-vriendelijke prijs en inbegrepen AI-agent; Trengo Pro als Nederlandstalig/EU-alternatief mits API nodig is).
2. Train een **RAG AI-agent** op tour-info, prijzen, beschikbaarheid en FAQ's voor 24/7 beantwoording — dit pakt direct het "steeds dezelfde vragen" + tijdzoneprobleem aan. Het 24-uurs gratis service-venster van WhatsApp maakt dit goedkoop.
- **Succesmeting**: reactietijd (doel: directe AI-respons buiten kantoortijd, en gemiddelde eerste-reactietijd binnen kantoortijd verlagen).

**Fase 2 — Workflow & documenten (week 8–16):**
3. Implementeer **n8n** als middleware en bouw de deal-flow: aanvraag → automatische supplier-beschikbaarheidscheck (WhatsApp-template) → offerte/itinerary (Travefy) → factuur → voucher → reservering, met koppeling naar het bestaande interne systeem.
4. Bouw de **supplier-/inventory-database** voor lodges en touroperators.

**Fase 3 — Betalingen & schaalbaarheid (week 16+):**
5. Richt een **US/EU-entiteit** in (Stripe Atlas of EU-BV) óf sluit een **Merchant-of-Record** aan voor EU-creditcardbetalingen via betaal-links; behoud Mopé/POS/bankoverschrijving lokaal.
6. Verifieer vooraf direct bij **Republic Bank Suriname** (EPay) en bij **2Checkout/Rapyd** of lokale/regionale online-acquiring voor een Suriname-merchant mogelijk is — dit kan de buitenlandse-entiteit-route vereenvoudigen.

**Drempels die de aanpak veranderen:**
- Als het aanvraagvolume sterk stijgt (>100/week) of meer gestandaardiseerde dag-tours online verkocht worden → overweeg een volwaardig booking-systeem (TourCMS/Rezdy) als kern.
- Als suppliers digitaliseren → vervang handmatige WhatsApp-checks door API/channel-manager-koppelingen.
- Als de buitenlandse-entiteit juridisch/fiscaal te zwaar blijkt → leun zwaarder op MoR + lokale betaalmethoden.

## Caveats
- **Betalingen zijn de grootste onzekerheid.** De conclusie dat Suriname-merchants geen Stripe/WeTravel/PayPal kunnen gebruiken is bevestigd via meerdere bronnen; de exacte haalbaarheid van 2Checkout/Rapyd voor een Suriname-gevestigde merchant is echter **niet bevestigd** en moet direct met de aanbieders worden geverifieerd. Republic Bank EPay voor Suriname is een open vraag.
- **ROI/conversiecijfers van AI-chatbots** komen grotendeels uit leveranciersmarketing en zijn indicatief, niet onafhankelijk bewezen.
- **Prijzen van SaaS** (Trengo, Respond.io, Travefy, WhatsApp-berichten) wijzigen regelmatig; bevestig actuele tarieven bij de leveranciers. Let specifiek op: Trengo's API zit pas in het Pro-plan, en Respond.io's AI/automatisering pas vanaf het Growth-plan.
- **Beschikbaarheidsbeheer bij lodges zonder systeem** blijft deels handmatig; volledige automatisering is afhankelijk van de bereidheid van suppliers om mee te werken aan een portal/WhatsApp-flow.
- Dit rapport richt zich op de technische architectuur; juridische/fiscale aspecten van een buitenlandse entiteit en gegevensbescherming (klantdata, PCI/AVG voor Europese klanten) vereisen apart advies.