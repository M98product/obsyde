import { put } from "@vercel/blob";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX = 2 * 1024 * 1024;

export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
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
  });
  return NextResponse.json({ url: blob.url });
}
