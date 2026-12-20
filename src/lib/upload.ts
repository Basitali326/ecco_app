"use client";
import { upload } from "@vercel/blob/client";

export type Folder = "bookings" | "staff" | "drivers" | "docs" | "logs";

/** Resize an image in the browser before upload (saves storage and mobile data). */
export function shrinkImage(file: Blob, maxSide = 1280, quality = 0.8): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read image"))), "image/jpeg", quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Invalid image"));
    };
    img.src = url;
  });
}

const safeName = (name: string) =>
  name.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "file";

/** Uploads a file to the private Blob store and returns its pathname. */
export async function uploadFile(folder: Folder, file: Blob, name = "photo", opts?: { maxSide?: number; quality?: number }) {
  const isImage = file.type.startsWith("image/");
  const body = isImage ? await shrinkImage(file, opts?.maxSide, opts?.quality) : file;
  const ext = isImage ? "jpg" : file.type === "application/pdf" ? "pdf" : "bin";
  const res = await upload(`${folder}/${safeName(name)}.${ext}`, body, {
    access: "private",
    handleUploadUrl: "/api/upload",
    contentType: isImage ? "image/jpeg" : file.type,
  });
  return res.pathname;
}

/** Converts a legacy "data:image/..." URL into a Blob for re-upload during import. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}
