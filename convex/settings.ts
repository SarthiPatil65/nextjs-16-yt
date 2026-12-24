import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import {
  getOrCreateSiteSettings,
  getSiteSettings,
  requireAdmin,
} from "./rbac";

const MIN_UPLOAD_SIZE_BYTES = 100 * 1024; // 100 KB
const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MIN_DIMENSION = 200;
const MAX_DIMENSION = 4096;
const MIN_AVIF_QUALITY = 35;
const MAX_AVIF_QUALITY = 95;

export const getPublicSettings = query({
  args: {},
  handler: async (ctx) => {
    const settings = await getSiteSettings(ctx);
    return {
      allowUserBlogUpload: settings.allowUserBlogUpload,
      allowUserBlogSharing: settings.allowUserBlogSharing,
      maxImageUploadSizeBytes: settings.maxImageUploadSizeBytes,
      imagePreset: settings.imagePreset,
      maxImageWidth: settings.maxImageWidth,
      maxImageHeight: settings.maxImageHeight,
      avifQuality: settings.avifQuality,
      updatedAt: settings.updatedAt,
    };
  },
});

export const getAdminSettings = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await getSiteSettings(ctx);
  },
});

export const updateSettings = mutation({
  args: {
    allowUserBlogUpload: v.boolean(),
    allowUserBlogSharing: v.boolean(),
    maxImageUploadSizeBytes: v.number(),
    imagePreset: v.union(
      v.literal("compact"),
      v.literal("balanced"),
      v.literal("high"),
    ),
    maxImageWidth: v.number(),
    maxImageHeight: v.number(),
    avifQuality: v.number(),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireAdmin(ctx);

    if (
      !Number.isFinite(args.maxImageUploadSizeBytes)
      || args.maxImageUploadSizeBytes < MIN_UPLOAD_SIZE_BYTES
      || args.maxImageUploadSizeBytes > MAX_UPLOAD_SIZE_BYTES
    ) {
      throw new ConvexError(
        `Maximum image upload size must be between ${MIN_UPLOAD_SIZE_BYTES} bytes (100 KB) and ${MAX_UPLOAD_SIZE_BYTES} bytes (50 MB).`,
      );
    }

    if (
      args.maxImageWidth < MIN_DIMENSION
      || args.maxImageWidth > MAX_DIMENSION
      || args.maxImageHeight < MIN_DIMENSION
      || args.maxImageHeight > MAX_DIMENSION
    ) {
      throw new ConvexError(
        `Image dimensions must be between ${MIN_DIMENSION}px and ${MAX_DIMENSION}px.`,
      );
    }

    if (
      args.avifQuality < MIN_AVIF_QUALITY
      || args.avifQuality > MAX_AVIF_QUALITY
    ) {
      throw new ConvexError(
        `AVIF quality must be between ${MIN_AVIF_QUALITY} and ${MAX_AVIF_QUALITY}.`,
      );
    }

    const existing = await getOrCreateSiteSettings(ctx);
    const now = Date.now();

    await ctx.db.patch(existing._id, {
      allowUserBlogUpload: args.allowUserBlogUpload,
      allowUserBlogSharing: args.allowUserBlogSharing,
      maxImageUploadSizeBytes: Math.round(args.maxImageUploadSizeBytes),
      imagePreset: args.imagePreset,
      maxImageWidth: Math.round(args.maxImageWidth),
      maxImageHeight: Math.round(args.maxImageHeight),
      avifQuality: Math.round(args.avifQuality),
      updatedBy: authUser._id,
      updatedAt: now,
    });

    return await ctx.db.get(existing._id);
  },
});
