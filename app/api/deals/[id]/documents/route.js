import crypto from "crypto";
import { q, one, ready } from "@/lib/db";
import { COMPANY } from "@/lib/knowledge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREFIX = { offerte: "OFF", factuur: "FAC", voucher: "VCH", reisvoorwaarden: "ALG", meeneemlijst: "PAK" };
// Alleen deze types schuiven de deal-status door in de flow
const NEXT_STATUS = { offerte: "offerte", factuur: "factuur", voucher: "voucher" };

const TERMS = [
  "Aanbetaling van 25% bevestigt de boeking; het restant vervalt uiterlijk 14 dagen voor vertrek.",
  "Annulering tot 30 dagen voor vertrek: 90% restitutie. 14–30 dagen: 50%. Minder dan 14 dagen: geen restitutie.",
  "Prijzen zijn in USD en gebaseerd op de op het moment van boeking bekende tarieven.",
  "Orange Travel is niet aansprakelijk voor wijzigingen door weersomstandigheden, overmacht of derden (lodges/transport).",
  "De reiziger is zelf verantwoordelijk voor geldige reisdocumenten, visum en aanbevolen vaccinaties.",
  "Een passende reis- en annuleringsverzekering wordt sterk aanbevolen.",
];

const PACKING = [
  "Paspoort + kopie, reisdocumenten en deze voucher",
  "Lichte katoenen kleding + regenjas (tropisch klimaat)",
  "Stevige wandelschoenen + slippers",
  "Muggenspray (DEET), zonnebrand en zonnehoed",
  "Herbruikbare waterfles en zaklamp/hoofdlamp",
  "Persoonlijke medicatie + malariaprofylaxe (raadpleeg reiskliniek)",
  "Verrekijker en camera (waterdichte zak)",
  "Contant geld (SRD/USD) — pinnen is beperkt in het binnenland",
];

export async function POST(req, { params }) {
  await ready();
  const { type } = await req.json();
  if (!Object.keys(PREFIX).includes(type)) {
    return Response.json({ error: "ongeldig type" }, { status: 400 });
  }

  const deal = await one("SELECT * FROM deals WHERE id = $1", [params.id]);
  if (!deal) return Response.json({ error: "deal not found" }, { status: 404 });

  const items = await q(
    `SELECT i.*, s.name AS supplier_name FROM deal_items i
     LEFT JOIN suppliers s ON s.id = i.supplier_id WHERE i.deal_id = $1`,
    [params.id]
  );

  const subtotal = items.reduce((sum, i) => sum + i.qty * i.unit_price, 0);

  const year = new Date().getFullYear();
  const { c: cnt } = await one("SELECT COUNT(*)::int AS c FROM documents WHERE type = $1", [type]);
  const number = `${PREFIX[type]}-${year}-${String(cnt + 1).padStart(4, "0")}`;

  const payload = {
    type,
    number,
    deal: {
      customer_name: deal.customer_name,
      destination: deal.destination,
      travel_dates: deal.travel_dates,
      pax: deal.pax,
    },
    items: items.map((i) => ({
      description: i.description,
      supplier: i.supplier_name,
      qty: i.qty,
      unit_price: i.unit_price,
      line_total: i.qty * i.unit_price,
    })),
    subtotal,
    created_at: new Date().toISOString(),
  };

  // Extra inhoud voor de nieuwe documenttypes
  if (type === "reisvoorwaarden") {
    payload.terms = TERMS;
  }
  if (type === "meeneemlijst") {
    payload.packing = PACKING;
    payload.tours = items.map((i) => i.description);
    payload.tourLink = `https://orangetravelsuriname.com/tours`;
    payload.tourTerms = "Volg altijd de instructies van de lokale gids. Respecteer natuur en inheemse gemeenschappen.";
  }

  const shareToken = crypto.randomBytes(16).toString("hex");
  const rows = await q(
    "INSERT INTO documents (deal_id, type, number, payload, share_token) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [params.id, type, number, JSON.stringify(payload), shareToken]
  );

  const newStatus = NEXT_STATUS[type];
  if (newStatus) await q("UPDATE deals SET status = $1 WHERE id = $2", [newStatus, params.id]);

  return Response.json({ id: rows[0].id, number });
}
