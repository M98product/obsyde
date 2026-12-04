import { put } from "@vercel/blob";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Upload non configuré (Vercel Blob)." }, { status: 501 });
  }
  const type = req.headers.get("content-type") || "";
  if (!ALLOWED.includes(type)) {
    return NextResponse.json({ error: "Format accepté : PNG, JPG, GIF ou WEBP." }, { status: 400 });
  }
  const body = await req.arrayBuffer();
  if (body.byteLength > 4 * 1024 * 1024) {
    return NextResponse.json({ error: "Image trop lourde (4 Mo max)." }, { status: 413 });
  }
  const ext = type.split("/")[1];
  const blob = await put(`coins/${Date.now()}.${ext}`, body, {
    access: "public",
    contentType: type,
    addRandomSuffix: true,
  });
  return NextResponse.json({ url: blob.url });
}
