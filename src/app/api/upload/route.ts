import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { readJson, route } from "@/lib/api";
import { FILE_PATH_RE, MAX_UPLOAD_BYTES, type UserRole } from "@/lib/constants";
import { HttpError, requireUser } from "@/lib/session";

// Who may upload into each folder
const FOLDER_ROLE: Record<string, UserRole> = {
  bookings: "STAFF",
  staff: "MANAGER",
  drivers: "MANAGER",
  docs: "MANAGER",
  logs: "MANAGER",
};

/** Issues short-lived tokens so the browser uploads straight to the private Blob store. */
export const POST = route(async (req) => {
  const body = (await readJson(req)) as HandleUploadBody;
  const result = await handleUpload({
    request: req,
    body,
    onBeforeGenerateToken: async (pathname) => {
      const folder = pathname.split("/")[0];
      if (!FILE_PATH_RE.test(pathname) || !FOLDER_ROLE[folder]) throw new HttpError(400, "Invalid upload path");
      await requireUser(FOLDER_ROLE[folder]);
      return {
        allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "application/pdf"],
        maximumSizeInBytes: MAX_UPLOAD_BYTES,
        addRandomSuffix: true,
      };
    },
  });
  return NextResponse.json(result);
});
