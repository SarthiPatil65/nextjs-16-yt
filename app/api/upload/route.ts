import { fetchQuery } from "convex/nextjs";
import { NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import { getToken } from "@/lib/auth-server";
import { formatBytes } from "@/lib/image-config";
import {
  HARD_RAW_INPUT_LIMIT_BYTES,
  optimizeImageToAvif,
} from "@/lib/image-optimizer";
import { uploadImageToRustfs } from "@/lib/rustfs";

export async function POST(request: Request) {
  try {
    const token = await getToken(request);
    if (!token) {
      return NextResponse.json(
        { error: "Authentication required to upload images." },
        { status: 401 },
      );
    }

    const profile = await fetchQuery(
      api.users.getCurrentProfile,
      {},
      { token },
    );

    if (!profile) {
      return NextResponse.json(
        { error: "Unable to verify authenticated user." },
        { status: 401 },
      );
    }

    if (!profile.permissions.isActive) {
      return NextResponse.json(
        { error: "Your account has been disabled by an administrator." },
        { status: 403 },
      );
    }

    if (!profile.permissions.canUploadBlogs) {
      return NextResponse.json(
        { error: "Blog upload permission is disabled by the administrator." },
        { status: 403 },
      );
    }

    const { settings } = profile;
    const maxBytes = settings.maxImageUploadSizeBytes;

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (
        Number.isFinite(contentLength)
        && contentLength > HARD_RAW_INPUT_LIMIT_BYTES + 256 * 1024
      ) {
        return NextResponse.json(
          {
            error: `Image exceeds the maximum raw upload safety limit of ${formatBytes(HARD_RAW_INPUT_LIMIT_BYTES)}.`,
          },
          { status: 413 },
        );
      }
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file provided. Include a 'file' field." },
        { status: 400 },
      );
    }

    if (file.type && !file.type.startsWith("image/")) {
      return NextResponse.json(
        {
          error:
            "Only image files are allowed. Uploaded images are automatically converted to AVIF.",
        },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Uploaded image file is empty." },
        { status: 400 },
      );
    }

    if (file.size > HARD_RAW_INPUT_LIMIT_BYTES) {
      return NextResponse.json(
        {
          error: `Image size (${formatBytes(file.size)}) exceeds the server raw safety limit of ${formatBytes(HARD_RAW_INPUT_LIMIT_BYTES)}.`,
        },
        { status: 413 },
      );
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());

    // Accepts any image format, converts to AVIF, and progressively compresses if beyond maxBytes
    const optimized = await optimizeImageToAvif(rawBuffer, {
      maxWidth: settings.maxImageWidth,
      maxHeight: settings.maxImageHeight,
      avifQuality: settings.avifQuality,
      maxInputSizeBytes: maxBytes,
    });

    // Store optimized AVIF image in RustFS
    const rustfsResult = await uploadImageToRustfs({
      buffer: optimized.buffer,
      contentType: optimized.contentType,
      metadata: {
        "uploaded-by": profile.userId,
        "original-format": file.type || "unknown",
        "optimized-format": "avif",
      },
    });

    return NextResponse.json({
      storageProvider: "rustfs" as const,
      imageKey: rustfsResult.key,
      imageUrl: rustfsResult.url,
      format: optimized.format,
      width: optimized.width,
      height: optimized.height,
      sizeBytes: optimized.sizeBytes,
      originalSizeBytes: optimized.originalSizeBytes,
      compressionRatio: optimized.compressionRatio,
      wasCompressedToFit: optimized.wasCompressedToFit,
      appliedQuality: optimized.appliedQuality,
      maxAllowedBytes: maxBytes,
    });
  }
  catch (error) {
    const message
      = error instanceof Error
        ? error.message
        : "Failed to process image upload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
