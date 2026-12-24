import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { ensureUserProfile, requireAdmin, requireAuth } from "./rbac";

export const createLoginRequest = mutation({
  args: {},
  handler: async (ctx) => {
    const authUser = await requireAuth(ctx);
    const profile = await ensureUserProfile(ctx, {
      _id: authUser._id,
      email: authUser.email,
      name: authUser.name,
    });

    if (profile.role === "admin") {
      return { status: "approved" as const };
    }

    if (!profile.requireLoginApproval) {
      return { status: "approved" as const };
    }

    const existing = await ctx.db
      .query("loginRequests")
      .withIndex("by_userId", q => q.eq("userId", authUser._id))
      .order("desc")
      .first();

    if (existing && existing.status === "pending") {
      return {
        requestId: existing._id,
        status: "pending" as const,
      };
    }

    const requestId = await ctx.db.insert("loginRequests", {
      userId: authUser._id,
      email: profile.email,
      name: profile.name,
      status: "pending",
      createdAt: Date.now(),
    });

    return {
      requestId,
      status: "pending" as const,
    };
  },
});

export const getMyLatestLoginRequest = query({
  args: {},
  handler: async (ctx) => {
    const authUser = await requireAuth(ctx);
    return await ctx.db
      .query("loginRequests")
      .withIndex("by_userId", q => q.eq("userId", authUser._id))
      .order("desc")
      .first();
  },
});

export const listLoginRequests = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("loginRequests").order("desc").collect();
  },
});

export const reviewLoginRequest = mutation({
  args: {
    requestId: v.id("loginRequests"),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
    adminNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireAdmin(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) {
      throw new ConvexError("Login request not found.");
    }

    await ctx.db.patch(args.requestId, {
      status: args.decision,
      adminNote: args.adminNote?.trim() || undefined,
      reviewedBy: authUser._id,
      reviewedAt: Date.now(),
    });

    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", q => q.eq("userId", request.userId))
      .first();

    if (profile && args.decision === "approved") {
      await ctx.db.patch(profile._id, {
        requireLoginApproval: false,
        updatedAt: Date.now(),
      });
    }

    return await ctx.db.get(args.requestId);
  },
});
