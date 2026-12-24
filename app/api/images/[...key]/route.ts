import { NextResponse } from "next/server";

import { getImageFromRustfs } from "@/lib/rustfs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: Array<string> }> },
) {
  try {
    const { key: keySegments } = await context.params;
    const objectKey = keySegments.map(decodeURIComponent).join("/");

    if (!objectKey || objectKey.includes("..")) {
      return NextResponse.json(
        { error: "Invalid image key." },
        { status: 400 },
      );
    }

    const object = await getImageFromRustfs(objectKey);
    if (!object.Body) {
      return NextResponse.json(
        { error: "Image not found." },
        { status: 404 },
      );
    }

    const bytes = await object.Body.transformToByteArray();

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": object.ContentType ?? "image/avif",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Length": String(bytes.byteLength),
      },
    });
  }
  catch {
    return NextResponse.json(
      { error: "Image not found in RustFS." },
      { status: 404 },
    );
  }
}
