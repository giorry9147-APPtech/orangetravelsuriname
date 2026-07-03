import { ready } from "@/lib/db";
import { authenticate, makeSessionCookie } from "@/lib/auth";
import { cookies } from "next/headers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  await ready();
  const { email, password } = await req.json();
  const user = await authenticate(email, password);
  if (!user) {
    return Response.json({ error: "Onjuiste e-mail of wachtwoord" }, { status: 401 });
  }
  const c = makeSessionCookie(user.id);
  cookies().set(c.name, c.value, c.options);
  return Response.json({ ok: true, name: user.name });
}
