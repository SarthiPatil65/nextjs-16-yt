import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { ensureUserProfile, requireActiveProfile } from "./rbac";

export const getCommentsByPostId = query({
  args: {
    postId: v.id("posts"),
  },
  handler: async (ctx, args) => {
    const data = await ctx.db
      .query("comments")
      .withIndex("by_post", q => q.eq("postId", args.postId))
      .order("desc")
      .collect();

    return data;
  },
});

export const createComment = mutation({
  args: {
    body: v.string(),
    postId: v.id("posts"),
  },
  handler: async (ctx, args) => {
    const { authUser } = await requireActiveProfile(ctx);
    const profile = await ensureUserProfile(ctx, {
      _id: authUser._id,
      email: authUser.email,
      name: authUser.name,
    });

    return await ctx.db.insert("comments", {
      postId: args.postId,
      body: args.body,
      authorId: authUser._id,
      authorName: profile.name,
    });
  },
});
