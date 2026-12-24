"use server";

import type z from "zod";

import { fetchMutation, fetchQuery } from "convex/nextjs";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { api } from "@/convex/_generated/api";
import { getToken } from "@/lib/auth-server";
import { optimizeImageToAvif } from "@/lib/image-optimizer";
import { uploadImageToRustfs } from "@/lib/rustfs";

import { postSchema } from "./schemas/blog";

export async function createBlogAction(values: z.infer<typeof postSchema>) {
  try {
    const parsed = postSchema.safeParse(values);

    if (!parsed.success) {
      return {
        error: "Please fill in a valid title, content, and image.",
      };
    }

    const token = await getToken();
    if (!token) {
      return {
        error: "You must be logged in to create a post.",
      };
    }

    const profile = await fetchQuery(
      api.users.getCurrentProfile,
      {},
      { token },
    );

    if (!profile || !profile.permissions.isActive) {
      return {
        error: "Your account is not active.",
      };
    }

    if (!profile.permissions.canUploadBlogs) {
      return {
        error: "Blog upload permission is disabled by the administrator.",
      };
    }

    const maxBytes = profile.settings.maxImageUploadSizeBytes;
    const rawBuffer = Buffer.from(await parsed.data.image.arrayBuffer());
    const optimized = await optimizeImageToAvif(rawBuffer, {
      maxWidth: profile.settings.maxImageWidth,
      maxHeight: profile.settings.maxImageHeight,
      avifQuality: profile.settings.avifQuality,
      maxInputSizeBytes: maxBytes,
    });

    const rustfsResult = await uploadImageToRustfs({
      buffer: optimized.buffer,
      contentType: optimized.contentType,
      metadata: {
        "uploaded-by": profile.userId,
        "optimized-format": "avif",
      },
    });

    await fetchMutation(
      api.posts.createPost,
      {
        body: parsed.data.content,
        title: parsed.data.title,
        imageKey: rustfsResult.key,
        imageUrl: rustfsResult.url,
        imageFormat: optimized.format,
        imageSizeBytes: optimized.sizeBytes,
        imageWidth: optimized.width,
        imageHeight: optimized.height,
        storageProvider: "rustfs",
      },
      { token },
    );
  }
  catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Failed to create post",
    };
  }

  updateTag("blog");
  return redirect("/blog");
}

export async function revalidateBlogCacheAction() {
  updateTag("blog");
}
