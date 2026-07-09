import { ready } from "@/lib/db";
import { getConnection } from "@/lib/quickbooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await ready();
  return Response.json(await getConnection());
}
