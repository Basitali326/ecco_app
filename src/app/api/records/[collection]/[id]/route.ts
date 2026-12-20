import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { isCollection, patchRecord, registry } from "@/lib/records";
import { HttpError, requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ collection: string; id: string }> };

async function resolve(params: Ctx["params"]) {
  const { collection, id } = await params;
  if (!isCollection(collection)) throw new HttpError(404, "Unknown collection");
  await requireUser(registry[collection].write);
  return { collection, id };
}

export const PATCH = route<Ctx>(async (req, { params }) => {
  const { collection, id } = await resolve(params);
  return NextResponse.json(await patchRecord(collection, id, await readJson(req)));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { collection, id } = await resolve(params);
  await registry[collection].remove(id);
  return NextResponse.json({ ok: true });
});
