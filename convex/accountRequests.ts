import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./rbac";

export const submitAccountRequest = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    const email = args.email.trim().toLowerCase();
    const reason = args.reason?.trim() ?? "";

    if (name.length < 2 || name.length > 50) {
      throw new ConvexError("Name must be between 2 and 50 characters.");
    }

    if (!email.includes("@") || !email.includes(".")) {
      throw new ConvexError("Please provide a valid email address.");
    }

    if (reason.length > 500) {
      throw new ConvexError("Reason must be at most 500 characters.");
    }

    const existingUser = await ctx.db
      .query("userProfiles")
      .withIndex("by_email", q => q.eq("email", email))
      .first();

    if (existingUser) {
      throw new ConvexError(
        "An account with this email already exists. Please use the User Login page.",
      );
    }

    const existingRequest = await ctx.db
      .query("accountRequests")
      .withIndex("by_email", q => q.eq("email", email))
      .first();

    if (existingRequest && existingRequest.status === "pending") {
      throw new ConvexError(
        "A pending account request for this email already exists. Please wait for admin approval.",
      );
    }

    const requestId = await ctx.db.insert("accountRequests", {
      name,
      email,
      reason: reason || undefined,
      status: "pending",
      createdAt: Date.now(),
    });

    return {
      requestId,
      status: "pending" as const,
    };
  },
});

export const getRequestStatusByEmail = query({
  args: {
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return null;
    }

    const request = await ctx.db
      .query("accountRequests")
      .withIndex("by_email", q => q.eq("email", email))
      .order("desc")
      .first();

    if (!request) {
      return { found: false as const };
    }

    return {
      found: true as const,
      name: request.name,
      email: request.email,
      status: request.status,
      accountCreated: Boolean(request.accountCreated),
      adminNote: request.adminNote ?? "",
      createdAt: request.createdAt,
      reviewedAt: request.reviewedAt,
    };
  },
});

export const markRequestAccountCreated = mutation({
  args: {
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    const request = await ctx.db
      .query("accountRequests")
      .withIndex("by_email", q => q.eq("email", email))
      .order("desc")
      .first();

    if (!request || request.status !== "approved") {
      throw new ConvexError("No approved account request found for this email.");
    }

    await ctx.db.patch(request._id, {
      accountCreated: true,
    });

    return { ok: true };
  },
});

export const listAccountRequests = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("accountRequests").order("desc").collect();
  },
});

export const updateAccountRequestStatus = mutation({
  args: {
    requestId: v.id("accountRequests"),
    status: v.union(v.literal("approved"), v.literal("rejected")),
    adminNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireAdmin(ctx);

    const request = await ctx.db.get(args.requestId);
    if (!request) {
      throw new ConvexError("Account request not found.");
    }

    await ctx.db.patch(args.requestId, {
      status: args.status,
      adminNote: args.adminNote?.trim() || undefined,
      reviewedBy: authUser._id,
      reviewedAt: Date.now(),
    });

    return await ctx.db.get(args.requestId);
  },
});
