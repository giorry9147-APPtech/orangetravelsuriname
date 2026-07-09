import { NextResponse } from "next/server";
import { ready } from "@/lib/db";
import { exchangeCode } from "@/lib/quickbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stap 2 van OAuth2: Intuit stuurt de browser hierheen terug met code + realmId.
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const realmId = searchParams.get("realmId");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const done = (status) => NextResponse.redirect(new URL(`/koppelingen?qb=${status}`, req.url));

  if (error) return done("denied");

  const expected = req.cookies.get("qb_oauth_state")?.value;
  if (!state || !expected || state !== expected) return done("state_mismatch");
  if (!code || !realmId) return done("error");

  try {
    await ready();
    await exchangeCode(req, code, realmId);
    const res = done("connected");
    res.cookies.delete("qb_oauth_state");
    return res;
  } catch {
    return done("error");
  }
}
