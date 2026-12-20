import { get } from "@vercel/blob";
import { route } from "@/lib/api";
import { FILE_PATH_RE } from "@/lib/constants";
import { HttpError, requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ path: string[] }> };

/** Streams a private Blob file to signed-in users only. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const pathname = (await params).path.map(decodeURIComponent).join("/");
  if (!FILE_PATH_RE.test(pathname) || pathname.includes("..")) throw new HttpError(400, "Invalid file path");
  // Booking photos are visible to all staff; personal files and driver receipts to managers only.
  await requireUser(pathname.startsWith("bookings/") ? "STAFF" : "MANAGER");

  const file = await get(pathname, { access: "private" });
  if (!file || !("stream" in file) || !file.stream) throw new HttpError(404, "File not found");
  return new Response(file.stream, {
    headers: {
      "Content-Type": file.blob.contentType ?? "application/octet-stream",
      "Cache-Control": "private, max-age=86400, immutable",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
