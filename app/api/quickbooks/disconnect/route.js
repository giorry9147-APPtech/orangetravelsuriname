import { ready } from "@/lib/db";
import { disconnect } from "@/lib/quickbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  await ready();
  await disconnect();
  return Response.json({ ok: true });
}
