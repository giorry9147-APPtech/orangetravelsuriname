import crypto from "crypto";
import { NextResponse } from "next/server";
import { isConfigured, authUrl } from "@/lib/quickbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stap 1 van OAuth2: stuur de operator door naar Intuit om de koppeling goed te keuren.
export async function GET(req) {
  if (!isConfigured()) {
    return NextResponse.redirect(new URL("/koppelingen?qb=unconfigured", req.url));
  }
  const state = crypto.randomBytes(16).toString("hex");
  const res = NextResponse.redirect(authUrl(req, state));
  res.cookies.set("qb_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}
