# Stappenplan — Orange Travel Booking Suite (master-checklist)

Live: **https://orange-travel-suriname.vercel.app** · Login: `admin@orangetravel.sr`
Laatst bijgewerkt tijdens de bouw. `[x]` = gedaan, `[ ]` = te doen.

---

## FASE 1 — Kernapplicatie (demo) ✅ KLAAR
- [x] Next.js-app + database, huisstijl/UI, dashboard
- [x] **Unified inbox** (WhatsApp, e-mail, Instagram, webform, telefoon, agent)
- [x] **Live Claude RAG-agent** (24/7, gegrond in kennisbank)
- [x] **Trips-beheer** (`/trips`): reisbureau beheert de tourcatalogus zelf in de database; AI leest live daaruit (geen code-deploy nodig voor nieuwe trips/prijzen)
- [x] **AI-kwalificatie** (bestemming/data/pax/budget uit gesprek → deal)
- [x] **Deal-flow** aanvraag → offerte → factuur → voucher → reservering
- [x] **Documenten**: offerte, factuur, voucher, reisvoorwaarden, meeneemlijst (print/PDF)
- [x] **Betaling** (methode + status), **QuickBooks-sync** (stub)
- [x] **Labels** (Binnenloper/VIP/Groep) + **binnenloper-snelflow**
- [x] **Supplier-/beschikbaarheidsbeheer** + WhatsApp-check vanuit de deal
- [x] **ONLINE-register** (klantenlijst + CSV/Excel-export)
- [x] **Dashboard-rapportage** (reactietijd, AI-%, omzet/funnel per kanaal)
- [x] **WhatsApp-webhook** (Meta-verificatie + ontvangst) + simulator

## FASE 2 — Live op productie ✅ KLAAR
- [x] Datalaag naar **Postgres** (Neon/Vercel), auto-schema + seed
- [x] **Vercel-project** + env-variabelen (ANTHROPIC_API_KEY, WHATSAPP_VERIFY_TOKEN, POSTGRES_URL)
- [x] Next.js **security-patch** (14.2.35)
- [x] Naar **GitHub** gepusht + **live gedeployed** + geverifieerd

## FASE 3 — Productie-hardening (code, geen externe accounts)
- [x] **Authenticatie**: login/logout, sessie-cookie, middleware beschermt alles, bcrypt
- [x] **Rate-limiting** op de publieke AI-webhook (kostenbeveiliging)
- [x] **Documenten naar klant sturen**: publieke deel-link `/d/[token]` + verzendknop, levering in het gesprek
- [ ] **E-handtekening** reisvoorwaarden (publieke onderteken-pagina → deal "ondertekend" + naam/datum)
- [ ] (optie) AI schrijft een **persoonlijke intro-alinea** voor de offerte
- [ ] Verdere hardening: inputvalidatie op alle endpoints, nette foutpagina's, logging/monitoring

## FASE 4 — Externe koppelingen (code = ik · accounts/keys = jij)
### 4a. WhatsApp live (BSP) — *in uitvoering*
- [x] Inkomende webhook (Meta-verify + ontvangst) — al af
- [ ] **Uitgaand versturen** via Meta Cloud API / 360dialog (code) — activeert met keys
- [ ] Jij: BSP-account (360dialog **of** Meta Cloud API), **WhatsApp Business-nummer**
- [ ] Jij: webhook-URL + verify-token instellen in de console
- [ ] Jij: `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` aanleveren → ik zet ze op Vercel
- [ ] Message-templates goedkeuren (voor berichten buiten het 24-uursvenster)

### 4b. Live kanalen
- [x] **Webformulier** (public intake-endpoint `/api/public/intake` + embedbaar formulier `/f` + beheerpagina `/webform` met kopieerbare iframe-snippet; landt als `webform`-gesprek in de inbox met direct AI-antwoord)
- [ ] **Instagram/Facebook** via Meta Graph-webhook (code) + jij: Meta-app + IG-Business-account
- [ ] **E-mail** inbound via provider (SendGrid/Mailgun inbound of Gmail-API) + jij: account/domein

### 4c. QuickBooks (echte OAuth) — *code klaar, demo-safe*
- [x] OAuth2-flow (connect/callback) + tokenopslag (`lib/quickbooks.js`, tokens in `app_settings`, auto-refresh)
- [x] Factuur-push via QuickBooks Online Invoice-API (find/create klant+item → invoice; valt terug op demo-stub zonder keys)
- [x] Beheerpagina `/koppelingen` (verbind/verbreek + status) + sidebar-link
- [ ] Jij: QuickBooks-app op developer.intuit.com → `client_id`, `client_secret`, redirect-URI (`<domein>/api/quickbooks/callback`)
- [ ] Jij: `QUICKBOOKS_CLIENT_ID` + `QUICKBOOKS_CLIENT_SECRET` (+ evt. `QUICKBOOKS_ENV`) aanleveren → ik zet ze op Vercel
- [ ] Jij: op `/koppelingen` klikken "Koppel QuickBooks" en QuickBooks Online-bedrijf koppelen

## FASE 5 — Betalingen (bewust uitgesteld — juridisch/fiscaal traject)
- [ ] Buitenlandse entiteit (Stripe Atlas) of Merchant-of-Record
- [ ] Betaal-link in de factuur-flow + Mopé/overschrijving lokaal
- [ ] Betaalstatus-webhook terug naar de deal

## FASE 6 — Nazorg / operationeel
- [ ] **API-key roteren** (is een paar keer langsgekomen) via Vercel-env + redeploy
- [ ] **Repo privé** maken als de interne docs niet openbaar mogen
- [ ] Eigen **domeinnaam** koppelen in Vercel (i.p.v. *.vercel.app)
- [ ] Extra **gebruikers/rollen** aanmaken voor het team
- [ ] Back-up-strategie voor de database

---

## Wat ik NU van jou nodig heb om door te bouwen aan 4a (WhatsApp live)
Kies je route en lever de gegevens aan:
- **Route Meta Cloud API (rechtstreeks):** een Meta-app + WhatsApp-nummer → je krijgt een `WHATSAPP_PHONE_NUMBER_ID` en een (permanent) `WHATSAPP_TOKEN`.
- **Route 360dialog (BSP, makkelijker):** account + nummer → je krijgt een API-key/endpoint.

Zodra je die hebt, zet ik ze veilig op Vercel en staat WhatsApp écht live. De code bouw ik nu alvast zodat het meteen werkt.
