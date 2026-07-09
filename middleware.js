import { NextResponse } from "next/server";

const enc = new TextEncoder();

async function verify(token, secret) {
  if (!token || !token.includes(".")) return false;
  const [b64, sig] = token.split(".");
  let payload;
  try {
    payload = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const macBuf = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const expected = [...new Uint8Array(macBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (expected !== sig) return false;
  const exp = Number(payload.split(".")[1]);
  return exp > Date.now();
}

// Publiek toegankelijk (geen login vereist)
function isPublic(pathname) {
  return (
    pathname === "/login" ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/whatsapp/webhook") || // Meta moet hierbij
    pathname.startsWith("/api/whatsapp/outbox") || // QR-bridge haalt hier uitgaande berichten op
    pathname.startsWith("/api/public") || // publieke deel-links
    pathname.startsWith("/d/") || // publieke documentweergave voor de klant
    pathname.startsWith("/sign") || // klant ondertekent reisvoorwaarden
    pathname === "/f" || // publiek/embedbaar website-aanvraagformulier
    pathname.startsWith("/f/")
  );
}

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const token = req.cookies.get("ot_session")?.value;
  const ok = await verify(token, process.env.APP_SECRET || "dev-insecure-secret-change-me");
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api")) {
    return new NextResponse(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
