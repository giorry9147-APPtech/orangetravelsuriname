import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

const connectionString =
  process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL;
const isLocal = !connectionString || /localhost|127\.0\.0\.1/.test(connectionString);

let pool = global.__otpool;
if (!pool) {
  pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 5,
  });
  global.__otpool = pool;
}

/** Voer een query uit en geef de rijen terug. */
export async function q(text, params) {
  const res = await pool.query(text, params);
  return res.rows;
}

/** Eén rij (of undefined). */
export async function one(text, params) {
  const rows = await q(text, params);
  return rows[0];
}

/** Lees een app-instelling (JSON-geparsed) of geef null. */
export async function getSetting(key) {
  const row = await one("SELECT value FROM app_settings WHERE key = $1", [key]);
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

/** Schrijf een app-instelling (als JSON). null verwijdert de sleutel. */
export async function setSetting(key, value) {
  if (value == null) {
    await q("DELETE FROM app_settings WHERE key = $1", [key]);
    return;
  }
  await q(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ($1,$2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)]
  );
}

// Tabellen aanmaken + seed (één keer per proces; veilig bij gelijktijdige cold starts).
let initPromise = global.__otinit;
export function ready() {
  if (!initPromise) {
    initPromise = init().catch((e) => {
      initPromise = null;
      global.__otinit = null;
      throw e;
    });
    global.__otinit = initPromise;
  }
  return initPromise;
}

async function init() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(727274)");

    await client.query(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT, location TEXT, whatsapp TEXT, rate_info TEXT,
        allotment INTEGER DEFAULT 0,
        availability_status TEXT DEFAULT 'unknown',
        last_checked TIMESTAMPTZ,
        notes TEXT
      );
      CREATE TABLE IF NOT EXISTS conversations (
        id SERIAL PRIMARY KEY,
        channel TEXT NOT NULL, customer_name TEXT, customer_contact TEXT, subject TEXT,
        status TEXT DEFAULT 'open',
        created_at TIMESTAMPTZ DEFAULT now(),
        last_message_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL,
        role TEXT NOT NULL, body TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS deals (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER, customer_name TEXT, destination TEXT, travel_dates TEXT,
        pax INTEGER DEFAULT 1, budget TEXT, status TEXT DEFAULT 'aanvraag', notes TEXT,
        created_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS deal_items (
        id SERIAL PRIMARY KEY, deal_id INTEGER NOT NULL, supplier_id INTEGER,
        description TEXT NOT NULL, qty INTEGER DEFAULT 1, unit_price REAL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS documents (
        id SERIAL PRIMARY KEY, deal_id INTEGER NOT NULL, type TEXT NOT NULL, number TEXT NOT NULL,
        payload TEXT, created_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // Workflow-uitbreidingen (idempotent — ook op bestaande tabellen)
    await client.query(`
      ALTER TABLE conversations ADD COLUMN IF NOT EXISTS label TEXT;
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS label TEXT;
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS payment_method TEXT;
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'open';
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS payment_amount REAL;
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS terms_signed BOOLEAN DEFAULT false;
      ALTER TABLE documents ADD COLUMN IF NOT EXISTS synced_quickbooks BOOLEAN DEFAULT false;
      ALTER TABLE documents ADD COLUMN IF NOT EXISTS quickbooks_ref TEXT;
      ALTER TABLE documents ADD COLUMN IF NOT EXISTS share_token TEXT;
      ALTER TABLE documents ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS wa_outbox (
        id SERIAL PRIMARY KEY,
        to_number TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now(),
        sent_at TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS trips (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT, duration TEXT,
        price_per_person_usd NUMERIC DEFAULT 0,
        min_pax INTEGER DEFAULT 1,
        highlights TEXT, includes TEXT, season TEXT,
        active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // Gebruikers (login) — idempotent: tabel + admin altijd zeker stellen
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT,
        role TEXT DEFAULT 'medewerker',
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@orangetravel.sr").toLowerCase();
    const adminPass = process.env.ADMIN_PASSWORD || "orange2026";
    await client.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1,$2,'Beheerder','admin')
       ON CONFLICT (email) DO NOTHING`,
      [adminEmail, bcrypt.hashSync(adminPass, 10)]
    );

    const { rows } = await client.query("SELECT COUNT(*)::int AS c FROM suppliers");
    if (rows[0].c === 0) await seed(client);

    const { rows: tripRows } = await client.query("SELECT COUNT(*)::int AS c FROM trips");
    if (tripRows[0].c === 0) await seedTrips(client);

    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function seedTrips(client) {
  const trips = [
    ["Brownsberg Natuurpark — 2 dagen", "Natuur / regenwoud", "2 dagen / 1 nacht", 245, 2,
      "Leo Val & Mazaroni-plateau; Boswandelingen met lokale gids; Overnachting in lodge met uitzicht over het stuwmeer",
      "Vervoer vanaf Paramaribo, Gids, Maaltijden, Entreegelden", "Hele jaar; beste in droge tijd (feb-apr, aug-nov)"],
    ["Galibi Zeeschildpadden — 3 dagen", "Natuur / kust", "3 dagen / 2 nachten", 410, 2,
      "Nachtelijke schildpadden-excursie (leatherback/green turtle); Bezoek inheemse dorpen Christiaankondre & Langamankondre; Boottocht over de Marowijne-rivier",
      "Boottransfer, Gids, Maaltijden, Overnachting in guesthouse", "Leg-/uitkomstseizoen schildpadden: maart t/m augustus"],
    ["Kabalebo Wildernis — 5 dagen", "Eco / wildernis (fly-in)", "5 dagen / 4 nachten", 1850, 2,
      "Vlucht naar afgelegen Kabalebo Nature Resort; Kano-, berg- en wandeltochten; Vogelspotten (toekans, ara's), zwemmen in kreken",
      "Retourvlucht, Volpension, Alle excursies, Gids", "Hele jaar, weersafhankelijk"],
    ["Paramaribo Stadstour — halve dag", "Cultuur / stad", "4 uur", 55, 1,
      "UNESCO-binnenstad & houten architectuur; Centrale Markt, Waterkant, synagoge naast moskee; Fort Zeelandia",
      "Vervoer, Gids, Entreegelden", "Hele jaar"],
    ["Commewijne Plantage Fietstour — 1 dag", "Cultuur / actief", "1 dag", 95, 2,
      "Veerboot over de Surinamerivier; Fietsen langs historische koffie- en cacaoplantages; Dolfijnen spotten bij zonsondergang (seizoensgebonden)",
      "Fiets, Veerboot, Gids, Lunch", "Hele jaar"],
  ];
  for (const t of trips) {
    await client.query(
      "INSERT INTO trips (name, type, duration, price_per_person_usd, min_pax, highlights, includes, season) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      t
    );
  }
}

async function seed(client) {
  // Lodges / suppliers
  const suppliers = [
    ["Bergendal Eco Resort", "Resort", "Bergendal", "+597 711-2200", "$90/nacht p.p.", 8, "confirmed", ""],
    ["Awarradam Jungle Lodge", "Lodge", "Boven-Suriname", "+597 712-8890", "$120/nacht p.p.", 6, "confirmed", ""],
    ["Danpaati River Lodge", "Lodge", "Boven-Suriname", "+597 713-4410", "$110/nacht p.p.", 4, "pending", ""],
    ["Palumeu Jungle Lodge", "Lodge (fly-in)", "Palumeu", "+597 720-5000", "Pakket incl. vlucht", 2, "pending", ""],
    ["Knini Paati", "Lodge", "Boven-Suriname", "+597 715-3322", "$95/nacht p.p.", 0, "unavailable", "12–18 jul"],
  ];
  for (const s of suppliers) {
    await client.query(
      "INSERT INTO suppliers (name, type, location, whatsapp, rate_info, allotment, availability_status, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      s
    );
  }

  // ch, name, contact, subject, createdMin, lastMin, resp, custText, replyText
  const CONVS = [
    ["whatsapp", "Anneke de Vries", "+31 6 2244 1100", "Jungle-tour 4 pers, 12–18 juli — prijs?", 7, 2, "ai",
      "Hoi! Wij willen met 4 personen een jungle-tour van 12 t/m 18 juli. Wat kost dat ongeveer?",
      "Leuk! Voor 12–18 juli hebben we mooie jungle-opties. De Kabalebo Wildernis (5 dagen) is vanaf $1850 p.p.; een Brownsberg/Awarradam-combinatie kan voordeliger. Hoeveel dagen zoeken jullie? Dan stuur ik een passend voorstel."],
    ["email", "Thomas Berg", "thomas.berg@example.nl", "Offerte familiereis Brownsberg, 2 weken", 33, 18, "agent",
      "Beste Orange Travel, graag een offerte voor een familiereis (2 volw, 2 kinderen) richting Brownsberg, ca. 2 weken in augustus.",
      "Dank Thomas! Ik stel een voorstel samen met Brownsberg + kustexcursies en stuur de offerte vandaag."],
    ["instagram", "Lisa Hartog", "@lisahartog", "Is de Galibi zeeschildpad-tour beschikbaar?", 45, 41, "ai",
      "Hi! Gezien jullie post over de schildpadden 😍 is de Galibi-tour in mei nog beschikbaar?",
      "Ja! De Galibi Zeeschildpadden-tour (3 dagen, vanaf $410 p.p.) loopt maart t/m augustus — mei is perfect. Voor hoeveel personen zal ik de beschikbaarheid checken?"],
    ["webform", "Marlon Pinas", "marlon.pinas@example.com", "Website-formulier: groepsreis 12 pers", 65, 60, null,
      "Aanvraag via website: groepsreis 12 personen, binnenland, oktober. Graag info.", null],
    ["agent", "Reisbureau Wanderlust", "boekingen@wanderlust.nl", "Agent: 3 boekingen bevestigen voor aug", 130, 120, "agent",
      "Hoi, kunnen jullie 3 boekingen voor augustus bevestigen? Vouchers graag deze week.",
      "Zeker — ik bevestig de drie boekingen en stuur de vouchers toe."],
    ["whatsapp", "Sandra Pool", "+597 8 12 34 56", "Stadstour Paramaribo zondag?", 190, 180, "ai",
      "Kan de stadstour Paramaribo aanstaande zondag?",
      "Ja, de Paramaribo Stadstour (halve dag, $55 p.p.) kan zondag. Met hoeveel personen komen jullie?"],
    ["email", "Familie Abrahams", "abrahams@example.nl", "Kabalebo 5 dagen september", 1450, 1440, "ai",
      "Graag info over Kabalebo, 5 dagen in september, 2 personen.",
      "De Kabalebo Wildernis (5 dagen, incl. vlucht) is vanaf $1850 p.p. September kan; ik check de beschikbaarheid en kom erop terug."],
    ["whatsapp", "John Doe", "+1 555 0142", "Commewijne fietstour prijs", 1500, 1495, "ai",
      "What's the price for the Commewijne bike tour?",
      "The Commewijne Plantation Bike Tour is $95 p.p. (1 day, incl. ferry, guide and lunch). How many people?"],
    ["instagram", "Priya Ramdin", "@priya.r", "Mooie foto's! Tours in mei?", 1600, 1595, "ai",
      "Wat een mooie foto's! Welke tours raden jullie aan in mei?",
      "Dank je! In mei zijn Galibi (schildpadden) en de regenwoudtochten ideaal. Wil je natuur, cultuur of een combinatie?"],
    ["webform", "Studiereis VU Amsterdam", "reizen@vu.example.nl", "Studiereis 20 pers", 1700, 1690, "ai",
      "Aanvraag studiereis, 20 personen, 8 dagen natuur + cultuur.",
      "Voor een groep van 20 stellen we een maatwerkprogramma samen (natuur + cultuur). Ik maak een voorstel met staffelprijzen."],
    ["email", "Henk Visser", "h.visser@example.nl", "Vraag over ontvangen factuur", 2900, 2890, "ai",
      "Ik heb de factuur ontvangen, klopt het bedrag voor 2 personen?",
      "Ik check de factuur en bevestig de bedragen per onderdeel."],
    ["whatsapp", "Maya Linscheer", "+31 6 9988 7766", "Galibi mei beschikbaar?", 2950, 2945, "ai",
      "Is Galibi half mei nog beschikbaar voor 2?",
      "Half mei is schildpadden-seizoen — top timing. Ik check de lodge-beschikbaarheid en stuur een voucher zodra bevestigd."],
    ["agent", "Reisbureau Globe", "ops@globe.example.nl", "Agent: boeking bevestigd", 3000, 2990, "agent",
      "Klant akkoord, graag definitief boeken en reserveren.",
      "Genoteerd — ik zet de reservering definitief en stuur de bevestiging."],
    ["email", "Carlos Mendes", "carlos.mendes@example.pt", "Brownsberg 2 dagen", 4350, 4345, "ai",
      "Info over Brownsberg 2-daagse voor 2 personen graag.",
      "De Brownsberg Natuurpark 2-daagse is vanaf $245 p.p. (incl. vervoer, gids, maaltijden). Welke datum heb je in gedachten?"],
  ];

  const convIds = [];
  for (const [ch, name, contact, subj, cMin, lMin, resp, cust, reply] of CONVS) {
    const r = await client.query(
      `INSERT INTO conversations (channel, customer_name, customer_contact, subject, status, created_at, last_message_at)
       VALUES ($1,$2,$3,$4,'open', now() - ($5 * interval '1 minute'), now() - ($6 * interval '1 minute')) RETURNING id`,
      [ch, name, contact, subj, cMin, lMin]
    );
    const id = r.rows[0].id;
    convIds.push(id);
    await client.query(
      "INSERT INTO messages (conversation_id, role, body, created_at) VALUES ($1,'customer',$2, now() - ($3 * interval '1 minute'))",
      [id, cust, cMin]
    );
    if (resp) {
      await client.query(
        "INSERT INTO messages (conversation_id, role, body, created_at) VALUES ($1,$2,$3, now() - ($4 * interval '1 minute'))",
        [id, resp, reply, lMin]
      );
    }
  }

  // [convIndex|null, name, dest, dates, pax, budget, status, items[[supplierId,desc,qty,unit]]]
  const DEALS = [
    [0, "Anneke de Vries", "Jungle binnenland", "12–18 juli", 4, "$4000", "aanvraag", []],
    [1, "Familie Berg", "Brownsberg + kust", "augustus", 4, "€6000", "offerte",
      [[1, "Bergendal Eco Resort (3 nachten)", 4, 90], [null, "Brownsberg Natuurpark 2 dagen", 4, 245]]],
    [4, "Reisbureau Wanderlust", "Binnenland (3 boekingen)", "augustus", 6, "-", "voucher",
      [[2, "Awarradam Jungle Lodge", 6, 120]]],
    [6, "Familie Abrahams", "Kabalebo", "september", 2, "$3700", "aanvraag", []],
    [9, "Studiereis VU Amsterdam", "Natuur + cultuur", "mei", 20, "-", "offerte",
      [[1, "Bergendal Eco Resort", 20, 90], [null, "Paramaribo Stadstour", 20, 55]]],
    [10, "Henk Visser", "Suriname rondreis", "juli", 2, "€3000", "factuur",
      [[null, "Galibi Zeeschildpadden 3 dagen", 2, 410], [null, "Brownsberg 2 dagen", 2, 245]]],
    [11, "Maya Linscheer", "Galibi", "half mei", 2, "$900", "voucher",
      [[null, "Galibi Zeeschildpadden 3 dagen", 2, 410]]],
    [12, "Reisbureau Globe", "Binnenland", "augustus", 2, "-", "reservering",
      [[2, "Awarradam Jungle Lodge", 2, 120]]],
    [12, "Carlos Mendes", "Brownsberg", "juni", 2, "$700", "offerte",
      [[null, "Brownsberg Natuurpark 2 dagen", 2, 245]]],
    [null, "Familie Jansen", "Commewijne", "mei", 3, "-", "aanvraag", []],
    [null, "R. Pieters", "Stadstour Paramaribo", "mei", 2, "-", "aanvraag", []],
    [null, "K. de Boer", "Kabalebo", "oktober", 2, "-", "aanvraag", []],
    [null, "T. Vermeer", "Galibi", "juni", 2, "-", "voucher",
      [[null, "Galibi Zeeschildpadden 3 dagen", 2, 410]]],
    [null, "M. Koning", "Brownsberg + Awarradam", "juli", 4, "-", "reservering",
      [[1, "Bergendal Eco Resort", 4, 90], [2, "Awarradam Jungle Lodge", 4, 120]]],
  ];

  for (const [ci, name, dest, dates, pax, budget, status, items] of DEALS) {
    const cid = ci == null ? null : convIds[ci];
    const dr = await client.query(
      "INSERT INTO deals (conversation_id, customer_name, destination, travel_dates, pax, budget, status, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,'') RETURNING id",
      [cid, name, dest, dates, pax, budget, status]
    );
    const did = dr.rows[0].id;
    for (const [sid, desc, qty, unit] of items) {
      await client.query(
        "INSERT INTO deal_items (deal_id, supplier_id, description, qty, unit_price) VALUES ($1,$2,$3,$4,$5)",
        [did, sid, desc, qty, unit]
      );
    }
  }

  // Workflow-realisme: één binnenloper, betaalde/ondertekende deals
  await client.query("UPDATE conversations SET label='binnenloper' WHERE customer_name='Sandra Pool'");
  await client.query(
    `UPDATE deals SET payment_status='betaald', payment_method='Mopé',
       payment_amount = (SELECT COALESCE(SUM(qty*unit_price),0) FROM deal_items WHERE deal_id = deals.id)
     WHERE status='reservering'`
  );
  await client.query("UPDATE deals SET terms_signed = true WHERE status IN ('voucher','reservering')");
}
