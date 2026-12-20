import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireUser } from "@/lib/session";

export const GET = route(async () => NextResponse.json(await requireUser()));
