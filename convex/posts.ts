import { ConvexError, v } from "convex/values";

import type { Doc } from "./_generated/dataModel";

import { mutation, query } from "./_generated/server";
import {
  ensureUserProfile,
  requireActiveProfile,
  requireAdmin,
  resolveUserImageSettings,
} from "./rbac";

export const createPost = mutation({
  args: {
    title: v.string(),
    body: v.string(),
    imageStorageId: v.optional(v.id("_storage")),
    imageKey: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    imageFormat: v.optional(v.string()),
    imageSizeBytes: v.optional(v.number()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
    storageProvider: v.optional(
      v.union(v.literal("rustfs"), v.literal("convex")),
    ),
    published: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { authUser, settings, permissions } = await requireActiveProfile(ctx);
    const profile = await ensureUserProfile(ctx, {
      _id: authUser._id,
      email: authUser.email,
      name: authUser.name,
    });

    if (!profile.isActive) {
      throw new ConvexError("Account is disabled by administrator");
    }

    if (!permissions.canUploadBlogs) {
      throw new ConvexError(
        "Blog upload permission is currently disabled by the administrator",
      );
    }

    const title = args.title.trim();
    const body = args.body.trim();
    if (title.length < 3 || title.length > 100) {
      throw new ConvexError("Title must be between 3 and 100 characters");
    }
    if (body.length < 10) {
      throw new ConvexError("Content must be at least 10 characters");
    }

    const effectiveImageSettings = resolveUserImageSettings(profile, settings);
    const maxAllowedBytes = effectiveImageSettings.maxImageUploadSizeBytes;

    let resolvedSizeBytes = args.imageSizeBytes;
    let resolvedProvider: "rustfs" | "convex" = "convex";

    if (args.imageKey && args.imageUrl) {
      // RustFS object (uploaded & AVIF-compressed via /api/upload)
      if (!args.imageKey.startsWith("blog/") || !args.imageUrl.startsWith("/api/images/")) {
        throw new ConvexError("Invalid RustFS image reference.");
      }
      if (
        args.imageSizeBytes !== undefined
        && args.imageSizeBytes > maxAllowedBytes
      ) {
        throw new ConvexError(
          `Uploaded image exceeds your administrator limit of ${Math.round((maxAllowedBytes / (1024 * 1024)) * 100) / 100} MB`,
        );
      }
      resolvedProvider = "rustfs";
    }
    else if (args.imageStorageId) {
      // Legacy Convex storage verification
      const storageMeta = await ctx.db.system.get(args.imageStorageId);
      if (!storageMeta) {
        throw new ConvexError("Uploaded image not found in storage");
      }
      if (storageMeta.size > maxAllowedBytes) {
        await ctx.storage.delete(args.imageStorageId);
        throw new ConvexError(
          `Uploaded image exceeds your administrator limit of ${Math.round((maxAllowedBytes / (1024 * 1024)) * 100) / 100} MB`,
        );
      }
      resolvedSizeBytes = storageMeta.size;
      resolvedProvider = "convex";
    }
    else {
      throw new ConvexError("A post image is required");
    }

    const isPublished = permissions.isAdmin
      ? (args.published ?? true)
      : false;
    const reviewStatus = permissions.isAdmin
      ? (isPublished ? ("approved" as const) : ("pending_review" as const))
      : ("pending_review" as const);
    const sharingEnabled = permissions.isAdmin && isPublished;

    const blogArticle = await ctx.db.insert("posts", {
      body,
      title,
      authorId: authUser._id,
      authorName: profile.name,
      authorEmail: profile.email,
      imageStorageId: args.imageStorageId,
      imageKey: args.imageKey,
      imageUrl: args.imageUrl,
      imageFormat: args.imageFormat ?? "avif",
      imageSizeBytes: resolvedSizeBytes,
      imageWidth: args.imageWidth,
      imageHeight: args.imageHeight,
      storageProvider: args.storageProvider ?? resolvedProvider,
      published: isPublished,
      reviewStatus,
      sharingEnabled,
      updatedAt: Date.now(),
    });

    return {
      postId: blogArticle,
      reviewStatus,
      published: isPublished,
    };
  },
});

export const getPosts = query({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db.query("posts").order("desc").collect();
    const publishedPosts = posts.filter(
      post =>
        post.published !== false
        && post.reviewStatus !== "pending_review"
        && post.reviewStatus !== "rejected",
    );

    return await Promise.all(
      publishedPosts.map(async (post) => {
        const resolvedImageUrl
          = post.imageUrl
            ?? (post.imageStorageId !== undefined
              ? await ctx.storage.getUrl(post.imageStorageId)
              : null);

        return {
          ...post,
          imageUrl: resolvedImageUrl,
        };
      }),
    );
  },
});

export const updateMyPost = mutation({
  args: {
    postId: v.id("posts"),
    title: v.string(),
    body: v.string(),
    imageStorageId: v.optional(v.id("_storage")),
    imageKey: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    imageFormat: v.optional(v.string()),
    imageSizeBytes: v.optional(v.number()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
    storageProvider: v.optional(
      v.union(v.literal("rustfs"), v.literal("convex")),
    ),
  },
  handler: async (ctx, args) => {
    const { authUser, profile, settings, permissions } = await requireActiveProfile(ctx);

    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError("Post not found");
    }

    if (post.authorId !== authUser._id && !permissions.isAdmin) {
      throw new ConvexError("You can only edit your own blog posts.");
    }

    const title = args.title.trim();
    const body = args.body.trim();
    if (title.length < 3 || title.length > 100) {
      throw new ConvexError("Title must be between 3 and 100 characters.");
    }
    if (body.length < 10) {
      throw new ConvexError("Content must be at least 10 characters.");
    }

    let imagePatch: {
      imageStorageId?: typeof args.imageStorageId;
      imageKey?: string;
      imageUrl?: string;
      imageFormat?: string;
      imageSizeBytes?: number;
      imageWidth?: number;
      imageHeight?: number;
      storageProvider?: "rustfs" | "convex";
    } = {};

    const effectiveImageSettings = resolveUserImageSettings(profile, settings);

    if (args.imageKey && args.imageUrl) {
      if (!args.imageKey.startsWith("blog/") || !args.imageUrl.startsWith("/api/images/")) {
        throw new ConvexError("Invalid RustFS image reference.");
      }
      if (
        args.imageSizeBytes !== undefined
        && args.imageSizeBytes > effectiveImageSettings.maxImageUploadSizeBytes
      ) {
        throw new ConvexError(
          `Uploaded image exceeds your limit of ${Math.round((effectiveImageSettings.maxImageUploadSizeBytes / (1024 * 1024)) * 100) / 100} MB.`,
        );
      }

      imagePatch = {
        imageKey: args.imageKey,
        imageUrl: args.imageUrl,
        imageFormat: args.imageFormat ?? "avif",
        imageSizeBytes: args.imageSizeBytes,
        imageWidth: args.imageWidth,
        imageHeight: args.imageHeight,
        storageProvider: "rustfs",
      };
    }
    else if (args.imageStorageId) {
      const storageMeta = await ctx.db.system.get(args.imageStorageId);
      if (!storageMeta) {
        throw new ConvexError("Uploaded image not found in storage.");
      }
      if (storageMeta.size > effectiveImageSettings.maxImageUploadSizeBytes) {
        await ctx.storage.delete(args.imageStorageId);
        throw new ConvexError(
          `Uploaded image exceeds your limit of ${Math.round((effectiveImageSettings.maxImageUploadSizeBytes / (1024 * 1024)) * 100) / 100} MB.`,
        );
      }

      if (post.imageStorageId && post.imageStorageId !== args.imageStorageId) {
        await ctx.storage.delete(post.imageStorageId);
      }

      imagePatch = {
        imageStorageId: args.imageStorageId,
        imageFormat: args.imageFormat ?? "avif",
        imageSizeBytes: storageMeta.size,
        imageWidth: args.imageWidth,
        imageHeight: args.imageHeight,
        storageProvider: "convex",
      };
    }

    // Re-queue regular user edits for Admin review so moderation cannot be bypassed
    const isAdminAuthor = permissions.isAdmin;

    await ctx.db.patch(args.postId, {
      title,
      body,
      ...imagePatch,
      ...(isAdminAuthor
        ? {}
        : {
            reviewStatus: "pending_review" as const,
            published: false,
            sharingEnabled: false,
          }),
      updatedAt: Date.now(),
    });

    return {
      postId: args.postId,
      needsReview: !isAdminAuthor,
      replacedImageKey:
        args.imageKey && post.imageKey && post.imageKey !== args.imageKey
          ? post.imageKey
          : null,
    };
  },
});

export const getMyPosts = query({
  args: {},
  handler: async (ctx) => {
    const { authUser, profile, permissions } = await requireActiveProfile(ctx);
    if (!permissions.isAdmin && profile?.requireLoginApproval) {
      return [];
    }
    const posts = await ctx.db
      .query("posts")
      .withIndex("by_author", q => q.eq("authorId", authUser._id))
      .order("desc")
      .collect();

    return await Promise.all(
      posts.map(async (post) => {
        const resolvedImageUrl
          = post.imageUrl
            ?? (post.imageStorageId !== undefined
              ? await ctx.storage.getUrl(post.imageStorageId)
              : null);

        return {
          ...post,
          imageUrl: resolvedImageUrl,
        };
      }),
    );
  },
});

export const reviewPost = mutation({
  args: {
    postId: v.id("posts"),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
    sharingEnabled: v.boolean(),
    adminReviewNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireAdmin(ctx);
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError("Post not found");
    }

    const isApproved = args.decision === "approved";

    await ctx.db.patch(args.postId, {
      reviewStatus: args.decision,
      published: isApproved,
      sharingEnabled: isApproved ? args.sharingEnabled : false,
      adminReviewNote: args.adminReviewNote?.trim() || undefined,
      reviewedBy: authUser._id,
      reviewedAt: Date.now(),
      updatedAt: Date.now(),
    });

    return await ctx.db.get(args.postId);
  },
});

export const togglePostSharing = mutation({
  args: {
    postId: v.id("posts"),
    sharingEnabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError("Post not found");
    }

    await ctx.db.patch(args.postId, {
      sharingEnabled: args.sharingEnabled,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(args.postId);
  },
});

export const getPostsForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const posts = await ctx.db.query("posts").order("desc").collect();

    return await Promise.all(
      posts.map(async (post) => {
        const resolvedImageUrl
          = post.imageUrl
            ?? (post.imageStorageId !== undefined
              ? await ctx.storage.getUrl(post.imageStorageId)
              : null);

        return {
          ...post,
          imageUrl: resolvedImageUrl,
        };
      }),
    );
  },
});

export const togglePublishPost = mutation({
  args: {
    postId: v.id("posts"),
    published: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError("Post not found");
    }

    await ctx.db.patch(args.postId, {
      published: args.published,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(args.postId);
  },
});

export const deletePost = mutation({
  args: {
    postId: v.id("posts"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError("Post not found");
    }

    if (post.imageStorageId) {
      await ctx.storage.delete(post.imageStorageId);
    }

    const comments = await ctx.db
      .query("comments")
      .withIndex("by_post", q => q.eq("postId", args.postId))
      .collect();

    await Promise.all(
      comments.map(comment => ctx.db.delete(comment._id)),
    );

    await ctx.db.delete(args.postId);
    return { deleted: true, imageKey: post.imageKey ?? null };
  },
});

export const listPostsWithLegacyConvexImages = query({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db.query("posts").collect();
    const results = [];

    for (const post of posts) {
      if (post.imageStorageId && (!post.imageKey || post.storageProvider !== "rustfs")) {
        const url = await ctx.storage.getUrl(post.imageStorageId);
        if (url) {
          results.push({
            _id: post._id,
            title: post.title,
            imageStorageId: post.imageStorageId,
            convexUrl: url,
          });
        }
      }
    }

    return results;
  },
});

export const setPostRustfsImage = mutation({
  args: {
    postId: v.id("posts"),
    imageKey: v.string(),
    imageUrl: v.string(),
    imageFormat: v.string(),
    imageSizeBytes: v.number(),
    imageWidth: v.number(),
    imageHeight: v.number(),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError("Post not found");
    }

    await ctx.db.patch(args.postId, {
      imageKey: args.imageKey,
      imageUrl: args.imageUrl,
      imageFormat: args.imageFormat,
      imageSizeBytes: args.imageSizeBytes,
      imageWidth: args.imageWidth,
      imageHeight: args.imageHeight,
      storageProvider: "rustfs",
      updatedAt: Date.now(),
    });

    return { updated: true };
  },
});

export const generateImageUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const { permissions } = await requireActiveProfile(ctx);

    if (!permissions.canUploadBlogs) {
      throw new ConvexError(
        "Blog upload permission is currently disabled by the administrator",
      );
    }

    return await ctx.storage.generateUploadUrl();
  },
});

export const getPostById = query({
  args: {
    postId: v.id("posts"),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId);

    if (!post) {
      return null;
    }

    const resolvedImageUrl
      = post.imageUrl
        ?? (post.imageStorageId !== undefined
          ? await ctx.storage.getUrl(post.imageStorageId)
          : null);

    return {
      ...post,
      imageUrl: resolvedImageUrl,
    };
  },
});

export const authorizePostShare = mutation({
  args: {
    postId: v.id("posts"),
  },
  handler: async (ctx, args) => {
    const { permissions } = await requireActiveProfile(ctx);

    const post = await ctx.db.get(args.postId);
    if (!post || (post.published === false && !permissions.isAdmin)) {
      throw new ConvexError("Post not found or not available for sharing.");
    }

    // Sharing permission is explicitly granted by the Admin during blog review
    if (!permissions.isAdmin && post.sharingEnabled !== true) {
      throw new ConvexError(
        "The administrator has not granted sharing permission for this blog post.",
      );
    }

    return {
      allowed: true,
      postId: post._id,
      title: post.title,
    };
  },
});

type searchResultTypes = {
  _id: string;
  title: string;
  body: string;
};

export const searchPosts = query({
  args: {
    term: v.string(),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const limit = args.limit;
    const results: Array<searchResultTypes> = [];
    const seen = new Set();

    const pushDocs = async (docs: Array<Doc<"posts">>) => {
      for (const doc of docs) {
        if (doc.published === false)
          continue;
        if (seen.has(doc._id))
          continue;

        seen.add(doc._id);
        results.push({
          _id: doc._id,
          title: doc.title,
          body: doc.body,
        });
        if (results.length >= limit)
          break;
      }
    };

    const titleMatches = await ctx.db
      .query("posts")
      .withSearchIndex("search_title", q => q.search("title", args.term))
      .take(limit);

    await pushDocs(titleMatches);

    if (results.length < limit) {
      const bodyMatches = await ctx.db
        .query("posts")
        .withSearchIndex("search_body", q => q.search("body", args.term))
        .take(limit);

      await pushDocs(bodyMatches);
    }

    return results;
  },
});
