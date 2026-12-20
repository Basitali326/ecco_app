import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { isCollection, registry } from "@/lib/records";
import { HttpError, requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ collection: string }> };

/** Create or update one record (an existing `id` updates). */
export const POST = route<Ctx>(async (req, { params }) => {
  const { collection } = await params;
  if (!isCollection(collection)) throw new HttpError(404, "Unknown collection");
  const spec = registry[collection];
  await requireUser(spec.write);
  return NextResponse.json(await spec.save(await readJson(req)));
});
