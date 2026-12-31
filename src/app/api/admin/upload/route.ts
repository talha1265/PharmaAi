import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { mediaAssets } from "@/db/schema";
import { jsonError, requireAdminApi } from "@/lib/api-helpers";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("Missing file field in multipart upload.", 400);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return jsonError(
        "Only PDF, JPEG, PNG, and WebP files are supported.",
        400
      );
    }
    if (file.size > MAX_BYTES) {
      return jsonError("File size must be 5 MB or smaller.", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");

    const db = getDb();
    const [inserted] = await db
      .insert(mediaAssets)
      .values({
        filename: file.name.slice(0, 120),
        mimeType: file.type,
        dataBase64: base64,
        sizeBytes: file.size,
      })
      .returning({ id: mediaAssets.id });

    const isPdf = file.type === "application/pdf";
    return NextResponse.json({
      id: inserted.id,
      mimeType: file.type,
      isPdf,
      url: isPdf ? `/api/media/${inserted.id}?type=pdf` : `/api/media/${inserted.id}`,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Upload failed.",
      500
    );
  }
}
