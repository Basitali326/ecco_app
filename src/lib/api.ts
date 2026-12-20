import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { HttpError } from "./session";

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Rejects cross-site writes: the Origin header must match the host. */
function checkOrigin(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients; the session cookie is SameSite=Lax anyway
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (new URL(origin).host !== host) throw new HttpError(403, "Cross-site request blocked");
}

/** Wraps a route handler with origin checks and consistent JSON error responses. */
export function route<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      checkOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError)
        return NextResponse.json(
          { error: "Invalid data", issues: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
          { status: 400 },
        );
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === "P2025") return NextResponse.json({ error: "Record not found" }, { status: 404 });
        if (e.code === "P2002") return NextResponse.json({ error: "Duplicate record" }, { status: 409 });
        if (e.code === "P2003") return NextResponse.json({ error: "Linked record not found" }, { status: 400 });
      }
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, e);
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  };
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
}
