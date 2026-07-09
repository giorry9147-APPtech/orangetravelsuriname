import { getSetting, setSetting } from "./db.js";

// Echte QuickBooks Online-koppeling (OAuth2 + Invoice-API).
// Demo-safe: zonder QUICKBOOKS_CLIENT_ID/SECRET is de koppeling "niet geconfigureerd"
// en valt de factuur-sync terug op de bestaande demo-stub. Zodra jij een Intuit-app
// aanmaakt en de env-variabelen levert, werkt de echte push.

const TOKEN_KEY = "quickbooks_tokens";

const AUTH_URL = "https://appcenter.intuit.com/connect/oauth2";
const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
const SCOPE = "com.intuit.quickbooks.accounting";
const MINOR_VERSION = "73";

/** Is de app-koppeling geconfigureerd (heeft de operator client-credentials gezet)? */
export function isConfigured() {
  return Boolean(process.env.QUICKBOOKS_CLIENT_ID && process.env.QUICKBOOKS_CLIENT_SECRET);
}

function env() {
  return (process.env.QUICKBOOKS_ENV || "sandbox").toLowerCase() === "production"
    ? "production"
    : "sandbox";
}

function apiBase() {
  return env() === "production"
    ? "https://quickbooks.api.intuit.com"
    : "https://sandbox-quickbooks.api.intuit.com";
}

/** Redirect-URI: env-override of afgeleid van de request-origin. Moet exact matchen
 *  met wat in de Intuit-app staat geregistreerd. */
export function redirectUri(req) {
  if (process.env.QUICKBOOKS_REDIRECT_URI) return process.env.QUICKBOOKS_REDIRECT_URI;
  const origin = new URL(req.url).origin;
  return `${origin}/api/quickbooks/callback`;
}

function basicAuth() {
  const raw = `${process.env.QUICKBOOKS_CLIENT_ID}:${process.env.QUICKBOOKS_CLIENT_SECRET}`;
  return Buffer.from(raw).toString("base64");
}

/** Bouw de Intuit-autorisatie-URL (stap 1 van OAuth2). */
export function authUrl(req, state) {
  const p = new URLSearchParams({
    client_id: process.env.QUICKBOOKS_CLIENT_ID,
    response_type: "code",
    scope: SCOPE,
    redirect_uri: redirectUri(req),
    state,
  });
  return `${AUTH_URL}?${p.toString()}`;
}

/** Wissel de autorisatiecode in voor tokens en sla ze op (stap 2 van OAuth2). */
export async function exchangeCode(req, code, realmId) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(req),
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth()}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
  });
  if (!res.ok) throw new Error(`token-uitwisseling mislukt (${res.status}): ${await res.text()}`);
  const t = await res.json();
  await storeTokens(t, realmId);
}

async function storeTokens(t, realmId, prev) {
  const now = Date.now();
  const tokens = {
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    realm_id: realmId || prev?.realm_id,
    // vernieuw iets vóór het echte verloop (marge van 60s)
    access_expires_at: now + (t.expires_in - 60) * 1000,
    refresh_expires_at: now + (t.x_refresh_token_expires_in || 8640000) * 1000,
    connected_at: prev?.connected_at || now,
  };
  await setSetting(TOKEN_KEY, tokens);
  return tokens;
}

async function refresh(tokens) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth()}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
  });
  if (!res.ok) throw new Error(`token-refresh mislukt (${res.status}): ${await res.text()}`);
  return storeTokens(await res.json(), tokens.realm_id, tokens);
}

/** Geldig access-token ophalen (ververst automatisch). null als niet verbonden. */
async function validAccessToken() {
  let tokens = await getSetting(TOKEN_KEY);
  if (!tokens?.refresh_token) return null;
  if (Date.now() >= tokens.access_expires_at) {
    tokens = await refresh(tokens);
  }
  return tokens;
}

/** Verbindingsstatus voor de UI. */
export async function getConnection() {
  const tokens = await getSetting(TOKEN_KEY);
  return {
    configured: isConfigured(),
    connected: Boolean(tokens?.refresh_token),
    env: env(),
    realmId: tokens?.realm_id || null,
    connectedAt: tokens?.connected_at || null,
  };
}

/** Verbreek de koppeling (verwijder tokens lokaal). */
export async function disconnect() {
  await setSetting(TOKEN_KEY, null);
}

// --- QuickBooks API-helpers ---

async function qbFetch(tokens, path, { method = "GET", body } = {}) {
  const url = `${apiBase()}/v3/company/${tokens.realm_id}${path}${path.includes("?") ? "&" : "?"}minorversion=${MINOR_VERSION}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${tokens.access_token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`QuickBooks API ${method} ${path} → ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

// Escape single quotes voor QuickBooks' SQL-achtige query-taal.
function esc(s) {
  return String(s).replace(/'/g, "\\'");
}

async function findOrCreateCustomer(tokens, name) {
  const safe = esc(name);
  const found = await qbFetch(tokens, `/query?query=${encodeURIComponent(`select * from Customer where DisplayName = '${safe}'`)}`);
  if (found.QueryResponse?.Customer?.length) return found.QueryResponse.Customer[0];
  const created = await qbFetch(tokens, "/customer", { method: "POST", body: { DisplayName: name } });
  return created.Customer;
}

async function findOrCreateServiceItem(tokens) {
  const name = "Reisarrangement";
  const found = await qbFetch(tokens, `/query?query=${encodeURIComponent(`select * from Item where Name = '${name}'`)}`);
  if (found.QueryResponse?.Item?.length) return found.QueryResponse.Item[0];

  // Voor een nieuw Service-item hebben we een inkomsten-rekening nodig.
  const accResp = await qbFetch(
    tokens,
    `/query?query=${encodeURIComponent("select * from Account where AccountType = 'Income' maxresults 1")}`
  );
  const income = accResp.QueryResponse?.Account?.[0];
  if (!income) throw new Error("Geen inkomsten-rekening gevonden in QuickBooks om een item aan te koppelen.");

  const created = await qbFetch(tokens, "/item", {
    method: "POST",
    body: {
      Name: name,
      Type: "Service",
      IncomeAccountRef: { value: income.Id },
    },
  });
  return created.Item;
}

/**
 * Push een factuur-document naar QuickBooks Online.
 * @param {{number:string, payload:object}} doc  document-record (payload al JSON-geparsed)
 * @returns {Promise<{id:string, docNumber:string, ref:string}>}
 */
export async function pushInvoice(doc) {
  const tokens = await validAccessToken();
  if (!tokens) throw new Error("QuickBooks is niet verbonden.");

  const payload = typeof doc.payload === "string" ? JSON.parse(doc.payload) : doc.payload;
  const customerName = payload?.deal?.customer_name || "Onbekende klant";

  const customer = await findOrCreateCustomer(tokens, customerName);
  const item = await findOrCreateServiceItem(tokens);

  const lines = (payload.items || []).map((li) => ({
    DetailType: "SalesItemLineDetail",
    Amount: Number(li.line_total ?? li.qty * li.unit_price) || 0,
    Description: li.description,
    SalesItemLineDetail: {
      ItemRef: { value: item.Id },
      Qty: li.qty || 1,
      UnitPrice: Number(li.unit_price) || 0,
    },
  }));

  if (lines.length === 0) {
    lines.push({
      DetailType: "SalesItemLineDetail",
      Amount: Number(payload.subtotal) || 0,
      Description: payload?.deal?.destination || "Reisarrangement",
      SalesItemLineDetail: { ItemRef: { value: item.Id } },
    });
  }

  const invoice = {
    CustomerRef: { value: customer.Id },
    DocNumber: doc.number,
    Line: lines,
    CustomerMemo: { value: `Bestemming: ${payload?.deal?.destination || "-"} · Reisdata: ${payload?.deal?.travel_dates || "-"}` },
  };

  const created = await qbFetch(tokens, "/invoice", { method: "POST", body: invoice });
  const inv = created.Invoice;
  return { id: inv.Id, docNumber: inv.DocNumber || doc.number, ref: `QBO-Invoice-${inv.Id}` };
}
