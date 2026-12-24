import { ConvexError } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

import { authComponent } from "./auth";

export const GLOBAL_SETTINGS_KEY = "global";

export const DEFAULT_SITE_SETTINGS = {
  key: GLOBAL_SETTINGS_KEY,
  allowUserBlogUpload: true,
  allowUserBlogSharing: true,
  maxImageUploadSizeBytes: 5 * 1024 * 1024, // 5 MB
  imagePreset: "balanced" as const,
  maxImageWidth: 1600,
  maxImageHeight: 1200,
  avifQuality: 70,
};

export type UserRole = "admin" | "user";

export type EffectivePermissions = {
  role: UserRole;
  isActive: boolean;
  canUploadBlogs: boolean;
  canShareBlogs: boolean;
  isAdmin: boolean;
};

type DbCtx = QueryCtx | MutationCtx;

export async function getSiteSettings(ctx: DbCtx) {
  const existing = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", q => q.eq("key", GLOBAL_SETTINGS_KEY))
    .first();

  if (existing) {
    return existing;
  }

  return {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: 0,
    updatedBy: undefined,
  };
}

export async function getOrCreateSiteSettings(ctx: MutationCtx) {
  const existing = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", q => q.eq("key", GLOBAL_SETTINGS_KEY))
    .first();

  if (existing) {
    return existing;
  }

  const now = Date.now();
  const id = await ctx.db.insert("siteSettings", {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: now,
  });

  const created = await ctx.db.get(id);
  if (!created) {
    throw new ConvexError("Failed to initialize site settings");
  }
  return created;
}

export async function getProfileByUserId(ctx: DbCtx, userId: string) {
  return await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", q => q.eq("userId", userId))
    .first();
}

export function isConfiguredAdminEmail(email: string) {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(configured && email.trim().toLowerCase() === configured);
}

export async function ensureUserProfile(
  ctx: MutationCtx,
  authUser: { _id: string; email: string; name: string },
): Promise<Doc<"userProfiles">> {
  const existing = await getProfileByUserId(ctx, authUser._id);
  if (existing) {
    return existing;
  }

  const anyAdmin = await ctx.db
    .query("userProfiles")
    .withIndex("by_role", q => q.eq("role", "admin"))
    .first();

  const shouldBeAdmin = isConfiguredAdminEmail(authUser.email) || !anyAdmin;
  const now = Date.now();

  const profileId = await ctx.db.insert("userProfiles", {
    userId: authUser._id,
    email: authUser.email,
    name: authUser.name,
    role: shouldBeAdmin ? "admin" : "user",
    canUploadBlogs: true,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  const created = await ctx.db.get(profileId);
  if (!created) {
    throw new ConvexError("Failed to create user profile");
  }

  return created;
}

export function resolveUserImageSettings(
  profile: Doc<"userProfiles"> | null,
  fallback: {
    maxImageUploadSizeBytes: number;
    imagePreset: "compact" | "balanced" | "high";
    maxImageWidth: number;
    maxImageHeight: number;
    avifQuality: number;
  },
) {
  return {
    maxImageUploadSizeBytes:
      profile?.maxImageUploadSizeBytes ?? fallback.maxImageUploadSizeBytes,
    imagePreset: profile?.imagePreset ?? fallback.imagePreset,
    maxImageWidth: profile?.maxImageWidth ?? fallback.maxImageWidth,
    maxImageHeight: profile?.maxImageHeight ?? fallback.maxImageHeight,
    avifQuality: profile?.avifQuality ?? fallback.avifQuality,
  };
}

export function resolveEffectivePermissions(
  profile: Doc<"userProfiles"> | null,
  _settings: {
    allowUserBlogUpload: boolean;
    allowUserBlogSharing: boolean;
  },
): EffectivePermissions {
  if (!profile) {
    return {
      role: "user",
      isActive: false,
      canUploadBlogs: false,
      canShareBlogs: false,
      isAdmin: false,
    };
  }

  const isAdmin = profile.role === "admin";
  if (!profile.isActive) {
    return {
      role: profile.role,
      isActive: false,
      canUploadBlogs: false,
      canShareBlogs: false,
      isAdmin,
    };
  }

  if (isAdmin) {
    return {
      role: "admin",
      isActive: true,
      canUploadBlogs: true,
      canShareBlogs: true,
      isAdmin: true,
    };
  }

  return {
    role: "user",
    isActive: true,
    // Every approved active user can write a blog and push it to Admin review.
    // Publishing & sharing permissions are granted by Admin during blog review.
    canUploadBlogs: true,
    canShareBlogs: true,
    isAdmin: false,
  };
}

export async function requireAuth(ctx: DbCtx) {
  const authUser = await authComponent.safeGetAuthUser(ctx);
  if (!authUser) {
    throw new ConvexError("Not authenticated");
  }
  return authUser;
}

export async function requireActiveProfile(ctx: DbCtx) {
  const authUser = await requireAuth(ctx);
  const profile = await getProfileByUserId(ctx, authUser._id);
  const settings = await getSiteSettings(ctx);

  if (!profile) {
    // Allow read-only fallback before profile sync completes;
    // mutation callers should call ensureUserProfile first.
    return {
      authUser,
      profile: null,
      settings,
      permissions: {
        role: isConfiguredAdminEmail(authUser.email)
          ? ("admin" as const)
          : ("user" as const),
        isActive: true,
        canUploadBlogs:
          isConfiguredAdminEmail(authUser.email)
          || settings.allowUserBlogUpload,
        canShareBlogs:
          isConfiguredAdminEmail(authUser.email)
          || settings.allowUserBlogSharing,
        isAdmin: isConfiguredAdminEmail(authUser.email),
      },
    };
  }

  const permissions = resolveEffectivePermissions(profile, settings);
  if (!permissions.isActive) {
    throw new ConvexError("Account is disabled by administrator");
  }

  return {
    authUser,
    profile,
    settings,
    permissions,
  };
}

export async function requireAdmin(ctx: DbCtx) {
  const { authUser, profile, settings, permissions } = await requireActiveProfile(ctx);
  if (!permissions.isAdmin) {
    throw new ConvexError("Admin access required");
  }
  return {
    authUser,
    profile,
    settings,
    permissions,
  };
}
