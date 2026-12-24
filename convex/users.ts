import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { authComponent } from "./auth";
import {
  ensureUserProfile,
  getProfileByUserId,
  getSiteSettings,
  isConfiguredAdminEmail,
  requireAdmin,
  requireAuth,
  resolveEffectivePermissions,
  resolveUserImageSettings,
} from "./rbac";

export const hasAnyAdmin = query({
  args: {},
  handler: async (ctx) => {
    const admin = await ctx.db
      .query("userProfiles")
      .withIndex("by_role", q => q.eq("role", "admin"))
      .first();
    return Boolean(admin);
  },
});

export const getCurrentProfile = query({
  args: {},
  handler: async (ctx) => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      return null;
    }

    const profile = await getProfileByUserId(ctx, authUser._id);
    const settings = await getSiteSettings(ctx);

    if (!profile) {
      const isAdmin = isConfiguredAdminEmail(authUser.email);
      return {
        userId: authUser._id,
        email: authUser.email,
        name: authUser.name,
        bio: "",
        avatarUrl: "",
        role: isAdmin ? ("admin" as const) : ("user" as const),
        canUploadBlogs: undefined,
        canShareBlogs: undefined,
        profileCompleted: false,
        requireLoginApproval: false,
        isActive: true,
        isSynced: false,
        permissions: {
          role: isAdmin ? ("admin" as const) : ("user" as const),
          isActive: true,
          canUploadBlogs: isAdmin,
          canShareBlogs: isAdmin || settings.allowUserBlogSharing,
          isAdmin,
        },
        settings: {
          allowUserBlogUpload: settings.allowUserBlogUpload,
          allowUserBlogSharing: settings.allowUserBlogSharing,
          maxImageUploadSizeBytes: settings.maxImageUploadSizeBytes,
          imagePreset: settings.imagePreset,
          maxImageWidth: settings.maxImageWidth,
          maxImageHeight: settings.maxImageHeight,
          avifQuality: settings.avifQuality,
        },
      };
    }

    const userImageSettings = resolveUserImageSettings(profile, settings);

    return {
      ...profile,
      bio: profile.bio ?? "",
      avatarUrl: profile.avatarUrl ?? "",
      isSynced: true,
      permissions: resolveEffectivePermissions(profile, settings),
      settings: {
        allowUserBlogUpload: settings.allowUserBlogUpload,
        allowUserBlogSharing: settings.allowUserBlogSharing,
        ...userImageSettings,
      },
    };
  },
});

export const syncCurrentUserProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const authUser = await requireAuth(ctx);
    const profile = await ensureUserProfile(ctx, {
      _id: authUser._id,
      email: authUser.email,
      name: authUser.name,
    });
    const settings = await getSiteSettings(ctx);

    return {
      ...profile,
      permissions: resolveEffectivePermissions(profile, settings),
    };
  },
});

export const updateMyProfile = mutation({
  args: {
    name: v.string(),
    bio: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const authUser = await requireAuth(ctx);
    const profile = await ensureUserProfile(ctx, {
      _id: authUser._id,
      email: authUser.email,
      name: authUser.name,
    });

    if (!profile.isActive) {
      throw new ConvexError("Account is disabled by administrator");
    }

    const trimmedName = args.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      throw new ConvexError("Name must be between 2 and 50 characters");
    }

    const trimmedBio = args.bio?.trim() ?? "";
    if (trimmedBio.length > 300) {
      throw new ConvexError("Bio must be at most 300 characters");
    }

    const trimmedAvatarUrl = args.avatarUrl?.trim() ?? "";
    if (
      trimmedAvatarUrl
      && !trimmedAvatarUrl.startsWith("https://")
      && !trimmedAvatarUrl.startsWith("http://")
    ) {
      throw new ConvexError("Avatar URL must start with http:// or https://");
    }

    await ctx.db.patch(profile._id, {
      name: trimmedName,
      bio: trimmedBio,
      avatarUrl: trimmedAvatarUrl,
      profileCompleted: true,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(profile._id);
  },
});

export const listUsersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("userProfiles").order("desc").collect();
    const settings = await getSiteSettings(ctx);

    return users.map(profile => ({
      ...profile,
      permissions: resolveEffectivePermissions(profile, settings),
      imageSettings: resolveUserImageSettings(profile, settings),
    }));
  },
});

export const adminProvisionUserProfile = mutation({
  args: {
    userId: v.string(),
    email: v.string(),
    name: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    canUploadBlogs: v.optional(v.boolean()),
    canShareBlogs: v.optional(v.boolean()),
    maxImageUploadSizeBytes: v.optional(v.number()),
    imagePreset: v.optional(
      v.union(
        v.literal("compact"),
        v.literal("balanced"),
        v.literal("high"),
      ),
    ),
    maxImageWidth: v.optional(v.number()),
    maxImageHeight: v.optional(v.number()),
    avifQuality: v.optional(v.number()),
    requireLoginApproval: v.optional(v.boolean()),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    if (args.maxImageUploadSizeBytes !== undefined) {
      const minBytes = 100 * 1024;
      const maxBytes = 50 * 1024 * 1024;
      if (
        !Number.isFinite(args.maxImageUploadSizeBytes)
        || args.maxImageUploadSizeBytes < minBytes
        || args.maxImageUploadSizeBytes > maxBytes
      ) {
        throw new ConvexError(
          "Max image upload size must be between 100 KB and 50 MB.",
        );
      }
    }

    const existing = await getProfileByUserId(ctx, args.userId);
    const now = Date.now();
    const isAdminRole = args.role === "admin";
    const resolvedCanUpload = isAdminRole
      ? true
      : (args.canUploadBlogs ?? false);

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name.trim(),
        email: args.email.trim().toLowerCase(),
        role: args.role,
        canUploadBlogs: resolvedCanUpload,
        canShareBlogs: args.canShareBlogs,
        isActive: args.isActive,
        ...(args.requireLoginApproval !== undefined
          ? {
              requireLoginApproval: args.requireLoginApproval,
            }
          : {}),
        ...(args.maxImageUploadSizeBytes !== undefined
          ? {
              maxImageUploadSizeBytes: Math.round(args.maxImageUploadSizeBytes),
            }
          : {}),
        ...(args.imagePreset !== undefined
          ? {
              imagePreset: args.imagePreset,
            }
          : {}),
        ...(args.maxImageWidth !== undefined
          ? {
              maxImageWidth: Math.round(args.maxImageWidth),
            }
          : {}),
        ...(args.maxImageHeight !== undefined
          ? {
              maxImageHeight: Math.round(args.maxImageHeight),
            }
          : {}),
        ...(args.avifQuality !== undefined
          ? {
              avifQuality: Math.round(args.avifQuality),
            }
          : {}),
        updatedAt: now,
      });
      return await ctx.db.get(existing._id);
    }

    const id = await ctx.db.insert("userProfiles", {
      userId: args.userId,
      email: args.email.trim().toLowerCase(),
      name: args.name.trim(),
      role: args.role,
      canUploadBlogs: resolvedCanUpload,
      canShareBlogs: args.canShareBlogs,
      maxImageUploadSizeBytes:
        args.maxImageUploadSizeBytes !== undefined
          ? Math.round(args.maxImageUploadSizeBytes)
          : undefined,
      imagePreset: args.imagePreset,
      maxImageWidth:
        args.maxImageWidth !== undefined
          ? Math.round(args.maxImageWidth)
          : undefined,
      maxImageHeight:
        args.maxImageHeight !== undefined
          ? Math.round(args.maxImageHeight)
          : undefined,
      avifQuality:
        args.avifQuality !== undefined
          ? Math.round(args.avifQuality)
          : undefined,
      isActive: args.isActive,
      requireLoginApproval: args.requireLoginApproval,
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(id);
  },
});

export const adminUpdateUserPermissions = mutation({
  args: {
    profileId: v.id("userProfiles"),
    role: v.union(v.literal("admin"), v.literal("user")),
    canUploadBlogs: v.union(v.boolean(), v.null()),
    canShareBlogs: v.union(v.boolean(), v.null()),
    isActive: v.boolean(),
    maxImageUploadSizeBytes: v.optional(v.number()),
    imagePreset: v.optional(
      v.union(
        v.literal("compact"),
        v.literal("balanced"),
        v.literal("high"),
      ),
    ),
    maxImageWidth: v.optional(v.number()),
    maxImageHeight: v.optional(v.number()),
    avifQuality: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireAdmin(ctx);

    const target = await ctx.db.get(args.profileId);
    if (!target) {
      throw new ConvexError("User profile not found");
    }

    if (target.userId === authUser._id && args.role !== "admin") {
      throw new ConvexError("You cannot remove your own admin role");
    }

    if (target.role !== "admin" && args.role === "admin") {
      throw new ConvexError(
        "Only one administrator is allowed on this platform.",
      );
    }

    if (target.userId === authUser._id && !args.isActive) {
      throw new ConvexError("You cannot deactivate your own admin account");
    }

    if (args.maxImageUploadSizeBytes !== undefined) {
      const minBytes = 100 * 1024;
      const maxBytes = 50 * 1024 * 1024;
      if (
        !Number.isFinite(args.maxImageUploadSizeBytes)
        || args.maxImageUploadSizeBytes < minBytes
        || args.maxImageUploadSizeBytes > maxBytes
      ) {
        throw new ConvexError(
          "Max image upload size must be between 100 KB and 50 MB.",
        );
      }
    }

    if (
      (args.maxImageWidth !== undefined
        && (args.maxImageWidth < 200 || args.maxImageWidth > 4096))
      || (args.maxImageHeight !== undefined
        && (args.maxImageHeight < 200 || args.maxImageHeight > 4096))
    ) {
      throw new ConvexError(
        "Image dimensions must be between 200px and 4096px.",
      );
    }

    if (
      args.avifQuality !== undefined
      && (args.avifQuality < 35 || args.avifQuality > 95)
    ) {
      throw new ConvexError("AVIF quality must be between 35 and 95.");
    }

    await ctx.db.patch(args.profileId, {
      role: args.role,
      canUploadBlogs:
        args.canUploadBlogs === null
          ? undefined
          : args.canUploadBlogs,
      canShareBlogs:
        args.canShareBlogs === null
          ? undefined
          : args.canShareBlogs,
      isActive: args.isActive,
      ...(args.maxImageUploadSizeBytes !== undefined
        ? {
            maxImageUploadSizeBytes: Math.round(args.maxImageUploadSizeBytes),
          }
        : {}),
      ...(args.imagePreset !== undefined
        ? {
            imagePreset: args.imagePreset,
          }
        : {}),
      ...(args.maxImageWidth !== undefined
        ? {
            maxImageWidth: Math.round(args.maxImageWidth),
          }
        : {}),
      ...(args.maxImageHeight !== undefined
        ? {
            maxImageHeight: Math.round(args.maxImageHeight),
          }
        : {}),
      ...(args.avifQuality !== undefined
        ? {
            avifQuality: Math.round(args.avifQuality),
          }
        : {}),
      updatedAt: Date.now(),
    });

    return await ctx.db.get(args.profileId);
  },
});

export const adminDeleteUser = mutation({
  args: {
    profileId: v.id("userProfiles"),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireAdmin(ctx);

    const target = await ctx.db.get(args.profileId);
    if (!target) {
      throw new ConvexError("User profile not found");
    }

    if (target.userId === authUser._id || target.role === "admin") {
      throw new ConvexError("You cannot delete the administrator account.");
    }

    // Delete all posts (and their images & comments) authored by this user
    const userPosts = await ctx.db
      .query("posts")
      .withIndex("by_author", q => q.eq("authorId", target.userId))
      .collect();

    for (const post of userPosts) {
      if (post.imageStorageId) {
        await ctx.storage.delete(post.imageStorageId);
      }
      const comments = await ctx.db
        .query("comments")
        .withIndex("by_post", q => q.eq("postId", post._id))
        .collect();
      await Promise.all(comments.map(c => ctx.db.delete(c._id)));
      await ctx.db.delete(post._id);
    }

    // Remove matching account requests for this email
    const requests = await ctx.db
      .query("accountRequests")
      .withIndex("by_email", q => q.eq("email", target.email.toLowerCase()))
      .collect();
    await Promise.all(requests.map(r => ctx.db.delete(r._id)));

    // Delete the user profile document
    await ctx.db.delete(args.profileId);

    return {
      deleted: true,
      email: target.email,
      deletedPostsCount: userPosts.length,
    };
  },
});

export const getAdminOverviewStats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const [users, posts, comments, settings] = await Promise.all([
      ctx.db.query("userProfiles").collect(),
      ctx.db.query("posts").collect(),
      ctx.db.query("comments").collect(),
      getSiteSettings(ctx),
    ]);

    const publishedPosts = posts.filter(p => p.published !== false).length;
    const adminCount = users.filter(u => u.role === "admin").length;
    const activeUsers = users.filter(u => u.isActive).length;

    return {
      totalUsers: users.length,
      activeUsers,
      adminCount,
      totalPosts: posts.length,
      publishedPosts,
      draftPosts: posts.length - publishedPosts,
      totalComments: comments.length,
      settings,
    };
  },
});
