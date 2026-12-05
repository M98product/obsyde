import { put } from "@vercel/blob";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX = 2 * 1024 * 1024;

export async function POST(req: Request) {
  // Accept the default name or any prefixed one (e.g. OBSYD_BLOB_READ_WRITE_TOKEN)
  const token =
    process.env.BLOB_READ_WRITE_TOKEN ||
    Object.entries(process.env).find(([k, v]) => k.endsWith("_READ_WRITE_TOKEN") && v?.startsWith("vercel_blob_rw_"))?.[1];
  if (!token) {
    return NextResponse.json({ error: "Upload not configured (connect a Blob store in Vercel)." }, { status: 501 });
  }
  const type = (req.headers.get("content-type") || "").split(";")[0];
  if (!ALLOWED.includes(type)) {
    return NextResponse.json({ error: "Accepted formats: .jpg, .png, .gif or .webp." }, { status: 400 });
  }
  const body = await req.arrayBuffer();
  if (body.byteLength > MAX) return NextResponse.json({ error: "Image too large (2 MB max)." }, { status: 413 });
  const blob = await put(`coins/${Date.now()}.${type.split("/")[1]}`, body, {
    access: "public",
    contentType: type,
    addRandomSuffix: true,
    token,
  });
  return NextResponse.json({ url: blob.url });
}
