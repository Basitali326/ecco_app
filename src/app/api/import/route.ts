import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { COLLECTIONS, registry } from "@/lib/records";
import { requireUser } from "@/lib/session";

const body = z.object({
  collection: z.enum(COLLECTIONS),
  items: z.array(z.unknown()).max(200),
});

export const maxDuration = 60;

/** Owner-only bulk import of legacy records (photos already uploaded by the browser). */
export const POST = route(async (req) => {
  await requireUser("OWNER");
  const { collection, items } = body.parse(await readJson(req));
  const errors: { index: number; error: string }[] = [];
  let saved = 0;
  for (const [index, item] of items.entries()) {
    try {
      await registry[collection].save(item);
      saved++;
    } catch (e) {
      const msg = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : (e as Error).message;
      errors.push({ index, error: msg.slice(0, 300) });
    }
  }
  return NextResponse.json({ saved, errors });
});
