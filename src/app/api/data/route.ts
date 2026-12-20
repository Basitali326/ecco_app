import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { loadAll } from "@/lib/records";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json(await loadAll(user), { headers: { "Cache-Control": "no-store" } });
});
